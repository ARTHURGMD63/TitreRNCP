/**
 * Le transport : adresse du serveur, jeton, décodage, copies hors ligne et
 * traduction des pannes. Voir index.ts pour la vue d'ensemble.
 */

import Constants from 'expo-constants';

import { cleLecture, copieAutorisee, memoriser, relire, signaler } from '../horsLigne';
import { noterEcriture } from '../listes';

/**
 * L'adresse du serveur.
 *
 * En développement, ce n'est PAS « localhost » : sur un téléphone, localhost
 * désigne le téléphone lui-même. Expo connaît l'adresse de la machine — c'est
 * par elle qu'il sert le bundle — et on la lui reprend, ce qui évite une IP
 * écrite en dur, fausse au prochain bail DHCP.
 *
 * En production, EXPO_PUBLIC_API_URL est fixée au moment du build. Sans
 * elle, un build de production appelait localhost en silence : chaque écran
 * échouait sans que rien ne dise pourquoi. Il s'arrête désormais au démarrage
 * avec une erreur explicite (constat MOB-13) ; le repli sur la machine de
 * développement n'existe qu'en __DEV__.
 */
export function adresseServeur(): string {
  const configuree = process.env.EXPO_PUBLIC_API_URL;
  if (configuree) return configuree.replace(/\/+$/, '');

  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    throw new Error('EXPO_PUBLIC_API_URL manquante : ce build ne sait pas où joindre le serveur Outsee.');
  }

  const hote = Constants.expoConfig?.hostUri?.split(':')[0];
  if (hote) return `http://${hote}:8080/TitreRNCP`;

  return 'http://localhost:8080/TitreRNCP';
}

/**
 * La version de l'application (app.json), envoyée sur chaque requête dans
 * l'en-tête X-App-Version : le serveur peut refuser une version trop
 * ancienne (426, code `mise_a_jour_requise`).
 */
export const VERSION_APP: string = Constants.expoConfig?.version ?? '';

export const BASE_API = `${adresseServeur()}/api/v1`;
const BASE_ACTIONS = `${adresseServeur()}/api`;

/** Les codes qui disent « ce jeton ne vaut plus rien », quel que soit le statut. */
const CODES_DECONNEXION = new Set(['jeton_invalide', 'non_authentifie']);

/** Erreur portant le code stable renvoyé par l'API. */
export class ErreurApi extends Error {
  /**
   * Le corps complet de la réponse refusée, quand le refus porte des données
   * utiles à l'écran (le scan refusé pour l'âge rend la personne scannée).
   */
  donnees?: Record<string, unknown>;

  constructor(message: string, readonly code: string, readonly statut: number) {
    super(message);
    this.name = 'ErreurApi';
  }
  /** Le jeton est absent, expiré ou révoqué : il faut se reconnecter. */
  get estDeconnecte(): boolean {
    return this.statut === 401 || CODES_DECONNEXION.has(this.code);
  }
  /** Le serveur refuse cette version de l'application (426). */
  get estMiseAJourRequise(): boolean {
    return this.code === 'mise_a_jour_requise';
  }
}

/**
 * Le rappel de déconnexion, enregistré par la session (session.tsx).
 *
 * Avant, un jeton expiré n'était détecté qu'au lancement : ensuite, chaque
 * écran échouait l'un après l'autre sans jamais renvoyer vers la connexion
 * (constat BUG-03). Désormais, toute réponse qui refuse le jeton envoyé
 * (401, ou code `jeton_invalide` / `non_authentifie`) prévient la session,
 * avec le jeton refusé : elle ne déconnecte que si c'est toujours le sien.
 */
let rappelDeconnexion: ((jetonRefuse: string) => void) | null = null;

/** Enregistre le rappel ; rend la fonction qui le retire. */
export function surDeconnexion(f: (jetonRefuse: string) => void): () => void {
  rappelDeconnexion = f;
  return () => {
    if (rappelDeconnexion === f) rappelDeconnexion = null;
  };
}

/**
 * Le rappel « mise à jour requise », enregistré par la racine (_layout.tsx).
 *
 * Le serveur refuse une version trop ancienne (426) ; sans ce rappel, chaque
 * écran affichait le message dans son coin, l'un après l'autre, et l'étudiant
 * pouvait continuer à naviguer dans une application qui ne marche plus
 * (constat ARC-02). La racine remplace alors toute l'application par un
 * écran bloquant (MiseAJourRequise.tsx).
 */
let rappelMiseAJour: ((message: string) => void) | null = null;

/** Enregistre le rappel ; rend la fonction qui le retire. */
export function surMiseAJourRequise(f: (message: string) => void): () => void {
  rappelMiseAJour = f;
  return () => {
    if (rappelMiseAJour === f) rappelMiseAJour = null;
  };
}

type Options = {
  methode?: 'GET' | 'POST';
  corps?: unknown;
  formulaire?: FormData;
  jeton?: string | null;
  params?: Record<string, string | number | undefined | null>;
};

async function requete<T>(url: string, { methode = 'GET', corps, formulaire, jeton }: Options, messageDefaut: string): Promise<T> {
  // Une écriture rend périmés les écrans déjà chargés (fraicheur.ts).
  if (methode !== 'GET') noterEcriture();
  const entetes: Record<string, string> = { Accept: 'application/json' };
  if (VERSION_APP) entetes['X-App-Version'] = VERSION_APP;
  if (corps !== undefined) entetes['Content-Type'] = 'application/json';
  if (jeton) entetes.Authorization = `Bearer ${jeton}`;

  // Sans délai maximal, un serveur injoignable laisse l'écran sur son rond qui
  // tourne indéfiniment — la pire des réponses, parce qu'elle n'en est pas une.
  //
  // Un envoi de fichier (formulaire) a droit à plus de temps : sur l'offre
  // gratuite de Render, un serveur endormi met jusqu'à une minute à se
  // réveiller au premier appel, et une photo met plus longtemps à téléverser
  // qu'un JSON. 15 s y coupait la connexion en pleine réveil du serveur —
  // le fichier n'atteignait jamais l'API, sans qu'aucun message ne le dise.
  const abandon = new AbortController();
  const minuteur = setTimeout(() => abandon.abort(), formulaire ? 45000 : 15000);

  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: methode,
      headers: entetes,
      body: formulaire ?? (corps !== undefined ? JSON.stringify(corps) : undefined),
      signal: abandon.signal,
    });
  } catch (e) {
    clearTimeout(minuteur);
    const interrompu = e instanceof Error && e.name === 'AbortError';
    throw new ErreurApi(interrompu ? 'Le serveur met trop de temps à répondre.' : 'Erreur réseau', interrompu ? 'delai' : 'reseau', 0);
  }
  clearTimeout(minuteur);

  const texte = await reponse.text();
  let donnees: any = null;
  try {
    donnees = texte ? JSON.parse(texte) : null;
  } catch {
    // En développement seulement : l'URL porte la recherche et les
    // identifiants, la réponse peut être une page d'erreur PHP (audit MOB-8).
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('Réponse non-JSON de', url, texte.slice(0, 200));
    throw new ErreurApi('Réponse inattendue du serveur.', 'reponse_illisible', reponse.status);
  }

  // Les points d'écriture répondent 200 avec success:false pour un refus
  // métier — « plus de place », « déjà inscrit ». Le message est fait pour
  // être affiché tel quel, c'est celui du site.
  if (!reponse.ok || donnees?.success === false) {
    // 426 : version trop ancienne. Le code est garanti, même si le corps ne
    // le porte pas ; le message du serveur est gardé tel quel.
    const code = reponse.status === 426 ? 'mise_a_jour_requise' : donnees?.code ?? String(reponse.status);
    const erreur = new ErreurApi(donnees?.message ?? messageDefaut, code, reponse.status);
    if (donnees && typeof donnees === 'object') erreur.donnees = donnees as Record<string, unknown>;
    // Un jeton refusé : la session repart à l'écran de connexion. Sans jeton
    // envoyé (connexion, mot de passe oublié), un 401 n'est qu'un refus.
    if (jeton && erreur.estDeconnecte && rappelDeconnexion) {
      try { rappelDeconnexion(jeton); } catch { /* jamais bloquant */ }
    }
    if (erreur.estMiseAJourRequise && rappelMiseAJour) {
      try { rappelMiseAJour(erreur.message); } catch { /* jamais bloquant */ }
    }
    throw erreur;
  }
  return donnees as T;
}

function urlAvecParams(base: string, params?: Options['params']) {
  const url = new URL(base);
  for (const [cle, valeur] of Object.entries(params ?? {})) {
    if (valeur !== undefined && valeur !== null && valeur !== '') url.searchParams.set(cle, String(valeur));
  }
  return url.toString();
}

/**
 * Une lecture authentifiée (GET avec jeton) de la liste blanche
 * (horsLigneRegles.ts) passe par la copie hors connexion : mise de côté quand
 * le serveur répond, relue quand il ne répond pas — réseau absent, délai
 * dépassé ou serveur en panne (5xx). Un refus du serveur (401, 404…) n'est jamais masqué par une
 * vieille copie. Les autres lectures ne sont ni écrites ni relues.
 */
export async function appelApi<T>(chemin: string, options: Options = {}): Promise<T> {
  const url = urlAvecParams(`${BASE_API}/${chemin.replace(/^\/+/, '')}`, options.params);
  const lecture = (options.methode ?? 'GET') === 'GET' && !!options.jeton && copieAutorisee(chemin);
  const cle = lecture ? cleLecture(url) : '';
  try {
    const rep = await requete<T>(url, options, 'Une erreur est survenue.');
    if (lecture) {
      signaler(cle, null);
      memoriser(cle, rep);
    }
    return rep;
  } catch (e) {
    // Serveur en panne (5xx, page d'erreur HTML d'un proxy) : même traitement
    // qu'un réseau absent, la copie vaut mieux qu'un écran vide. Un refus
    // explicite (4xx) n'est jamais masqué.
    if (lecture && e instanceof ErreurApi && (e.code === 'reseau' || e.code === 'delai' || e.code === 'reponse_illisible' || e.statut >= 500)) {
      const copie = await relire<T>(cle);
      if (copie) {
        signaler(cle, copie.le);
        return copie.donnees;
      }
    }
    throw e;
  }
}

export function action<T>(fichier: string, jeton: string, corps: unknown): Promise<T> {
  return requete<T>(`${BASE_ACTIONS}/${fichier}`, { methode: 'POST', corps, jeton }, 'Erreur');
}

