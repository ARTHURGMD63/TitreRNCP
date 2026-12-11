/**
 * Notifications push : permission, jeton de l'appareil, réaction au toucher.
 *
 * Trois règles :
 *
 *  1. LA PERMISSION SE DEMANDE UNE FOIS, POUR UNE RAISON QUE LA PERSONNE
 *     COMPREND — jamais au lancement. iOS ne repose pas la question après un
 *     refus : une demande à froid, refusée par réflexe, est perdue pour de bon.
 *     Une fois connecté (étudiant ou établissement), une feuille explique à
 *     quoi servent les notifications et propose de les activer — une seule
 *     fois par appareil (propositionAFaire). Le réglage reste ensuite dans
 *     « Mon compte » ; après un refus définitif, il renvoie aux réglages du
 *     téléphone (constat MOB-02 : la permission n'était jamais demandée).
 *
 *  2. LE JETON SUIT LE COMPTE. Il est rattaché au serveur à chaque ouverture
 *     de session (il peut changer), et retiré à la déconnexion : le prochain
 *     à se connecter sur ce téléphone ne reçoit pas les messages du
 *     précédent.
 *
 *  3. L'APPLICATION NE NAVIGUE QUE VERS CE QU'ELLE CONNAÎT. `routeSure()`
 *     (pushRegles.ts) filtre l'adresse portée par la notification.
 *
 * Ce qui part, à qui et quand : tout est décidé côté serveur
 * (includes/push.php) — préférences, nuit, plafonds.
 */

import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { api, ErreurApi } from './api';
import { routeSure, type EtatPermission } from './pushRegles';

const CLE_JETON_PUSH = 'outsee.jetonPush';
/**
 * Une déconnexion faite hors ligne : la session dont le téléphone n'a pas
 * pu être retiré. Elle n'est révoquée qu'une fois le retrait fait, sinon
 * plus rien ne prouverait au serveur que la demande vient de ce compte.
 */
const CLE_RETRAIT = 'outsee.retraitPush';
/** Un rattachement par heure au plus pour une même session, au retour au premier plan. */
const INTERVALLE_SYNCHRO_MS = 60 * 60 * 1000;
let derniereSynchro: { jeton: string; quand: number } | null = null;
/** Posée une fois la feuille de proposition montrée, quelle que soit la réponse. */
const CLE_PROPOSITION = 'outsee.pushPropose';

/** Les canaux Android : un par catégorie, pour que chacune se règle dans le système. */
const CANAUX: { id: string; nom: string; importance: Notifications.AndroidImportance }[] = [
  { id: 'social', nom: 'Abonnements et invitations', importance: Notifications.AndroidImportance.HIGH },
  { id: 'rappels', nom: 'Rappels de soirée', importance: Notifications.AndroidImportance.HIGH },
  { id: 'lieux', nom: 'Offres des lieux suivis', importance: Notifications.AndroidImportance.DEFAULT },
  { id: 'annonces', nom: 'Annonces Outsee', importance: Notifications.AndroidImportance.DEFAULT },
  { id: 'compte', nom: 'Mon compte', importance: Notifications.AndroidImportance.HIGH },
];

/**
 * À appeler une fois, au chargement de l'application : comportement d'une
 * notification reçue pendant qu'elle est ouverte (bandeau, sans son), et
 * canaux Android. Sans gestionnaire, une notification reçue au premier plan
 * n'apparaît pas.
 */
export function configurerNotifications(): void {
  // Pas de notifications distantes sur le web : rien à configurer.
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    // Les canaux doivent exister avant la demande de permission (Android 13+).
    for (const canal of CANAUX) {
      void Notifications.setNotificationChannelAsync(canal.id, { name: canal.nom, importance: canal.importance });
    }
  }
}

export async function etatPermission(): Promise<EtatPermission> {
  // Un simulateur ne reçoit aucune notification distante.
  if (Platform.OS === 'web' || !Device.isDevice) return 'indisponible';
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return 'accordee';
    return p.canAskAgain ? 'a_demander' : 'refusee';
  } catch {
    return 'indisponible';
  }
}

/**
 * Vrai si la feuille « Activer les notifications » doit être montrée : la
 * permission n'a encore jamais été demandée au système, et la feuille n'a
 * pas déjà été montrée sur ce téléphone. Un refus (même « Plus tard ») ne
 * la fait jamais revenir : le réglage de « Mon compte » prend le relais.
 */
export async function propositionAFaire(): Promise<boolean> {
  if ((await etatPermission()) !== 'a_demander') return false;
  try {
    return (await SecureStore.getItemAsync(CLE_PROPOSITION)) === null;
  } catch {
    // Trousseau indisponible : mieux vaut ne rien proposer que proposer à chaque fois.
    return false;
  }
}

/** La feuille de proposition a été montrée : elle ne reviendra pas. */
export async function marquerPropositionFaite(): Promise<void> {
  try {
    await SecureStore.setItemAsync(CLE_PROPOSITION, '1');
  } catch {
    // Sans trousseau, propositionAFaire() répond déjà non.
  }
}

/** Après un refus définitif, seuls les réglages du téléphone peuvent rendre la permission. */
export function ouvrirReglagesSysteme(): void {
  Linking.openSettings().catch(() => {});
}

/** Demande la permission au système, puis rattache l'appareil si elle est donnée. */
export async function activerNotifications(jetonSession: string): Promise<EtatPermission> {
  const avant = await etatPermission();
  if (avant === 'indisponible' || avant === 'refusee') return avant;

  if (avant === 'a_demander') {
    try {
      const rep = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
      if (!rep.granted) return rep.canAskAgain ? 'a_demander' : 'refusee';
    } catch {
      return 'indisponible';
    }
  }

  await synchroniserAppareil(jetonSession);
  return 'accordee';
}

/**
 * Le toucher d'une notification : ouvre la page qu'elle désigne, si elle
 * figure dans la liste de routeSure() — sinon rien. Couvre aussi
 * l'application lancée par ce toucher (dernière réponse, relue une fois).
 * Rend la fonction qui retire l'écoute.
 */
export function ecouterOuvertures(naviguer: (route: string) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const ouvrir = (reponse: Notifications.NotificationResponse | null) => {
    const route = routeSure(reponse?.notification.request.content.data?.url);
    if (route) naviguer(route);
  };
  Notifications.getLastNotificationResponseAsync()
    .then((reponse) => {
      ouvrir(reponse);
      if (reponse) return Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  const abonnement = Notifications.addNotificationResponseReceivedListener(ouvrir);
  return () => abonnement.remove();
}

/** Le projet Expo : sans lui, aucun jeton ne peut être obtenu (voir app.config.js). */
function idProjet(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/**
 * Rattache ce téléphone au compte connecté — seulement si la permission est
 * DÉJÀ donnée : au lancement, on ne demande rien.
 */
export async function synchroniserAppareil(jetonSession: string): Promise<void> {
  try {
    if ((await etatPermission()) !== 'accordee') return;
    const projectId = idProjet();
    if (!projectId) {
      if (__DEV__) console.warn('Notifications : aucun identifiant de projet Expo (extra.eas.projectId).');
      return;
    }

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.pushEnregistrer(jetonSession, data, Platform.OS === 'ios' ? 'ios' : 'android', Device.modelName ?? undefined);
    await SecureStore.setItemAsync(CLE_JETON_PUSH, data);
    derniereSynchro = { jeton: jetonSession, quand: Date.now() };
  } catch (e) {
    // Hors ligne, Expo injoignable : ce n'est pas bloquant, on réessaiera à la
    // prochaine ouverture.
    if (__DEV__) console.warn('Notifications : appareil non enregistré', e);
  }
}

/** Le retour au premier plan : rattache à nouveau, sauf si c'est déjà fait depuis moins d'une heure. */
export async function synchroniserSiAncien(jetonSession: string): Promise<void> {
  if (derniereSynchro?.jeton === jetonSession && Date.now() - derniereSynchro.quand < INTERVALLE_SYNCHRO_MS) return;
  await synchroniserAppareil(jetonSession);
}

/**
 * Ce téléphone ne reçoit plus rien pour ce compte. Rend faux si le serveur
 * n'a pas pu être prévenu (hors ligne) : il faudra réessayer.
 */
export async function retirerAppareil(jetonSession: string): Promise<boolean> {
  try {
    const jeton = await SecureStore.getItemAsync(CLE_JETON_PUSH);
    if (!jeton) return true;
    await api.pushRetirer(jetonSession, jeton);
    await SecureStore.deleteItemAsync(CLE_JETON_PUSH);
    return true;
  } catch (e) {
    // Session déjà refusée : le serveur ne l'acceptera plus, et le prochain
    // compte connecté ici reprendra le jeton (push.php, ON DUPLICATE KEY).
    return e instanceof ErreurApi && e.estDeconnecte;
  }
}

/**
 * La déconnexion côté serveur : le téléphone est retiré du compte AVANT la
 * révocation (après, le jeton qui le prouve ne vaudrait plus rien). Hors
 * ligne, les deux sont remis à plus tard (rejouerRetrait) : sinon l'ancien
 * compte continuerait de recevoir ses notifications sur ce téléphone.
 */
export async function quitterServeur(jetonSession: string, revoquer: (jeton: string) => Promise<unknown>): Promise<void> {
  if (await retirerAppareil(jetonSession)) {
    try {
      await revoquer(jetonSession);
    } catch {
      // Le jeton expirera de lui-même.
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(CLE_RETRAIT, jetonSession);
  } catch {
    // Sans trousseau, rien à rejouer : le prochain compte reprendra le jeton.
  }
}

/** Au lancement et au retour au premier plan : finit une déconnexion faite hors ligne. */
export async function rejouerRetrait(revoquer: (jeton: string) => Promise<unknown>): Promise<void> {
  let attente: string | null = null;
  try {
    attente = await SecureStore.getItemAsync(CLE_RETRAIT);
  } catch {
    return;
  }
  if (!attente) return;
  if (!(await retirerAppareil(attente))) return;
  try {
    await revoquer(attente);
  } catch (e) {
    if (!(e instanceof ErreurApi && e.estDeconnecte)) return;
  }
  await SecureStore.deleteItemAsync(CLE_RETRAIT).catch(() => {});
}
