/**
 * La carte d'événement du hub (Explorer).
 *
 * Refonte 2026-11 : une seule carte, accent pour la première de la liste,
 * blanche pour les suivantes. Une offre flash garde son décompte, sa
 * réduction et son compte à rebours ; seul l'habillage change.
 *
 * Suivre le lieu et s'inscrire passent par les mêmes points d'API que
 * toujours, avec les mêmes libellés d'erreur et les mêmes toasts. Les
 * confettis ne partent qu'après une inscription réussie.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Photo } from './Photo';
import { actions, ErreurApi, type Evenement } from '../api';
import { dateFr, dureeCourte, heure, ts } from '../format';
import { creerHorloge } from '../horloge';
import { ageMinimum, libelleApresEchecInscription, libelleBoutonCarte, rubriqueEvenement, statutsCarte, type StatutCarte } from '../regles';
import { useJeton } from '../session';
import { espace, fixe, fs, haloStatut, hauteurBouton, rayon, sans, statuts as STATUTS } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { BoutonAction, BoutonContour, CarteRefonte, Pastille, QuiYVa, useRubrique } from './Design';
import { Jauge } from './Elements';
import { LigneInscrits } from './Inscrits';
import { Icone, type NomIcone } from './Icone';
import { T } from './Texte';
import { useToast } from './Toast';

// ─── Comptes à rebours ──────────────────────────────────────────────────────

/**
 * Une seule minuterie d'une seconde pour toutes les cartes (horloge.ts),
 * arrêtée quand l'application passe en arrière-plan : personne ne regarde
 * le décompte, la batterie n'a pas à le payer.
 */
const horloge = creerHorloge(1000);
let suitAppState = false;

function suivrePremierPlan() {
  if (suitAppState) return;
  suitAppState = true;
  if (AppState.currentState && AppState.currentState !== 'active') horloge.pause();
  AppState.addEventListener('change', (etat) => {
    if (etat === 'active') horloge.reprendre();
    else horloge.pause();
  });
}

/**
 * L'heure, rafraîchie chaque seconde tant que `actif`. `jusqua` (ms) arrête
 * l'horloge une fois cet instant passé : le décompte avant le début d'une
 * soirée n'a plus rien à compter ensuite.
 */
function useMaintenant(actif = true, jusqua?: number) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    if (!actif) return;
    suivrePremierPlan();
    let desabonner: (() => void) | null = null;
    desabonner = horloge.abonner((t) => {
      setMaintenant(t);
      if (jusqua !== undefined && t >= jusqua && desabonner) {
        desabonner();
        desabonner = null;
      }
    });
    return () => { desabonner?.(); };
  }, [actif, jusqua]);
  return maintenant;
}

/**
 * Vrai une fois l'instant `ms` passé ; une seule minuterie, posée pour cet
 * instant (pas un battement par seconde pour chaque carte du fil).
 */
function useEchu(ms: number) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const reste = ms - Date.now();
    // Au-delà de ~24 jours, setTimeout déborde : la liste sera rechargée d'ici là.
    if (reste > 2 ** 31 - 1) return;
    const id = setTimeout(() => setMaintenant(Date.now()), Math.max(0, reste));
    return () => clearTimeout(id);
  }, [ms]);
  return maintenant >= ms;
}

/**
 * « En cours ». Sur une carte accent, la pastille est un voile blanc.
 * Le point vert qui respirait est retiré (retour du 4 décembre 2026 : trop
 * « généré ») ; la pastille reste immobile.
 */
export function PastilleEnCours({ quoi = 'Soirée', surAccent, petite }: { quoi?: string; surAccent?: boolean; petite?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      accessible accessibilityLabel={`${quoi} en cours`}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: petite ? 3 : 5, paddingHorizontal: petite ? 8 : 10, borderRadius: petite ? 8 : rayon.sm, backgroundColor: surAccent ? fixe.voileAccent : c.surface2 }}
    >
      <Text style={{ fontFamily: sans(500), fontSize: petite ? fs[2] : fs[3], color: surAccent ? fixe.blanc : c.noir }}>En cours</Text>
    </View>
  );
}

/** Pendant statique de PastilleEnCours pour ce qui n'a pas encore commencé. */
export function PastilleAVenir({ quoi = 'Soirée', surAccent, petite }: { quoi?: string; surAccent?: boolean; petite?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      accessible accessibilityLabel={`${quoi} à venir`}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: petite ? 3 : 5, paddingHorizontal: petite ? 8 : 10, borderRadius: petite ? 8 : rayon.sm, backgroundColor: surAccent ? fixe.voileAccent : c.surface2 }}
    >
      <Text style={{ fontFamily: sans(500), fontSize: petite ? fs[2] : fs[3], color: surAccent ? fixe.blanc : c.noir }}>À venir</Text>
    </View>
  );
}

/** « Flash · 12min05s », « Flash · 2h55 », « Flash · 1j11h », puis « Expiré » (app.js, [data-expiry]). */
function libelleFlash(expiry: number, maintenant: number) {
  const diff = expiry * 1000 - maintenant;
  if (diff <= 0) return 'Expiré';
  return `Flash ${dureeCourte(diff)}`;
}

/** « dans 1j11h », « dans 2h05 », « dans 12min04s », « EN COURS » (app.js). */
export function libelleDebut(debut: number, maintenant: number) {
  const diff = debut * 1000 - maintenant;
  if (diff <= 0) return 'EN COURS';
  return `dans ${dureeCourte(diff)}`;
}

// ─── Suivre un lieu (.btn-suivre-lieu) ──────────────────────────────────────

/**
 * « + Suivre » / « Suivi ». `media` : posé sur une carte accent ou une
 * photo — contour blanc translucide.
 */
/** `grand` : à la taille des boutons d'action (fiche du lieu, à côté d'« Itinéraire »). */
function BoutonSuivreLieu({ etabId, suivi, media, grand }: { etabId: number; suivi: boolean; media?: boolean; grand?: boolean }) {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const [etat, setEtat] = useState<'none' | 'accepted'>(suivi ? 'accepted' : 'none');
  const [attente, setAttente] = useState(false);
  // Comme useInscription : la liste rechargée a le dernier mot (le même lieu
  // suivi depuis une autre carte, ou depuis sa fiche).
  const [suiviVu, setSuiviVu] = useState(suivi);
  if (suivi !== suiviVu) {
    setSuiviVu(suivi);
    setEtat(suivi ? 'accepted' : 'none');
  }

  async function basculer() {
    if (attente) return;
    setAttente(true);
    try {
      const rep = await actions.suivi(jeton, etat === 'none' ? 'follow' : 'unfollow', 'etablissement', etabId);
      const nouvel = rep.etat === 'accepted' ? 'accepted' : 'none';
      setEtat(nouvel);
      // Suivre un lieu est immédiat (pas de demande, contrairement à une
      // personne) : « Demande envoyée » était faux.
      toast(rep.message || (nouvel === 'accepted' ? 'Lieu suivi' : 'Lieu retiré de tes suivis'));
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setAttente(false);
    }
  }

  const abonne = etat === 'accepted';
  const fond = abonne ? (media ? fixe.blanc : c.noir) : 'transparent';
  const encre = abonne ? (media ? fixe.basalte : c.surEncre) : media ? fixe.blanc : c.noir;
  const filet = abonne ? fond : media ? fixe.filetMedia : c.line2;

  return (
    <PressableAnime
      onPress={basculer}
      accessibilityRole="button"
      accessibilityLabel={abonne ? 'Ne plus suivre ce lieu' : 'Suivre ce lieu'}
      accessibilityState={{ busy: attente, checked: abonne }}
      disabled={attente}
      hitSlop={8}
      style={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: grand ? 6 : 4, borderWidth: 1.5, borderColor: filet, borderRadius: grand ? rayon.bouton : 8, minHeight: grand ? hauteurBouton.normal : 30, paddingHorizontal: grand ? 14 : 10, backgroundColor: fond }}
    >
      {/* Même règle que les autres boutons : en attente, la roue prend la
          place de l'icône et le libellé reste, la largeur ne bouge pas. */}
      {attente ? <ActivityIndicator size="small" color={encre} style={{ width: 12, height: 12, transform: [{ scale: 0.7 }] }} />
        : abonne ? <Icone nom="check" taille={12} couleur={encre} trait={2.5} /> : null}
      <Text style={{ fontFamily: sans(600), fontSize: grand ? fs[4] + 1 : fs[2], color: encre }}>{abonne ? 'Suivi' : '+ Suivre'}</Text>
    </PressableAnime>
  );
}

// ─── S'inscrire (.btn-join-event) ───────────────────────────────────────────

function useInscription(ev: Evenement) {
  const jeton = useJeton();
  const toast = useToast();
  const [etat, setEtat] = useState<'libre' | 'attente' | 'inscrit' | 'vient'>(ev.deja_inscrit ? 'inscrit' : 'libre');
  const [libelleErreur, setLibelleErreur] = useState<string | null>(null);
  // Le serveur a le dernier mot : quand la liste rechargée dit autre chose
  // (pass annulé depuis l'onglet Pass), la carte suit au lieu de garder
  // l'état de sa première apparition.
  const [inscritVu, setInscritVu] = useState(ev.deja_inscrit);
  if (ev.deja_inscrit !== inscritVu) {
    setInscritVu(ev.deja_inscrit);
    setEtat(ev.deja_inscrit ? 'inscrit' : 'libre');
    setLibelleErreur(null);
  }
  // Refonte : les confettis ne partent qu'après la réussite réelle.
  const [fete, setFete] = useState(0);

  async function inscrire() {
    setEtat('attente');
    try {
      await actions.inscrire(jeton, ev.id);
      setEtat('vient');
      setFete((n) => n + 1);
      // « Rendez-vous ce soir » s'affichait aussi pour une soirée dans deux semaines.
      toast('Tu es inscrit ! Ton pass est dans l’onglet Pass.', 'success');
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : 'Erreur réseau';
      // Comme le site : le bouton affiche la raison du refus (« Complet »).
      setLibelleErreur(libelleApresEchecInscription(e instanceof ErreurApi ? e.statut : null, msg));
      setEtat('libre');
      toast(msg, 'error');
    }
  }
  return { etat, libelleErreur, inscrire, fete };
}

// ─── Carte d'événement ──────────────────────────────────────────────────────

/** Le titre des cartes d'événement (soirées et Culture). */
const TITRE_CARTE = 20;

/**
 * Hauteur de la photo du lieu en haut de la carte. 140 avant le 2026-12-09 :
 * une carte prenait presque tout l'écran d'un iPhone, on n'en voyait qu'une.
 */
const HAUTEUR_MEDIA = 112;
/** La tuile de date chevauche la photo de la moitié de sa hauteur. */
const TUILE_DATE = { largeur: 52, hauteur: 56 } as const;
/** Au-delà de ce remplissage, la carte affiche « Plus que N places ». */
const SEUIL_RARETE = 70;
const ORANGE_RARETE = '#FF5424';

/**
 * Carte d'événement (refonte du 2026-11-19), pensée pour donner envie :
 *  - en haut, la photo de couverture du lieu (sinon un aplat de la couleur
 *    de la rubrique, celle de la fiche), avec le statut à gauche et le
 *    style de musique à droite ;
 *  - la date en tuile, à cheval sur la photo ;
 *  - le titre, puis le lieu, l'horaire et « + Suivre » (suivre un lieu, c'est
 *    recevoir ses soirées dans « Pour moi » et une notification à chaque
 *    nouvel événement) ;
 *  - un seul signal : les amis qui y vont, sinon « Plus que N places » quand
 *    la soirée est presque pleine, sinon rien ;
 *  - « Inviter » en icône et une seule action principale, à droite.
 *
 * Prix, réduction, âge minimum, co-organisateurs, note du lieu et clôture
 * des inscriptions vivent dans la fiche de l'événement.
 */
/**
 * Le décompte d'une offre flash, dans son propre composant : c'est lui seul
 * qui se redessine chaque seconde, et non la carte entière (photo, jauge,
 * boutons).
 */
function PastilleFlash({ expiry }: { expiry: number }) {
  const maintenant = useMaintenant(true);
  return <PastilleStatut statut="flash" libelle={libelleFlash(expiry, maintenant)} />;
}

/**
 * La pastille d'un statut (flash, en cours, à la une), à la couleur de son
 * halo : on reconnaît la carte avant d'avoir lu quoi que ce soit.
 */
export function PastilleStatut({ statut, libelle }: { statut: StatutCarte; libelle?: string }) {
  const { couleur, encre, libelle: defaut } = STATUTS[statut];
  const texte = libelle ?? defaut;
  return (
    <View
      accessible accessibilityLabel={texte}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: couleur }}
    >
      {statut === 'flash' ? <Icone nom="eclair" taille={12} couleur={encre} trait={2.5} />
        : statut === 'une' ? <Icone nom="etoile" taille={12} couleur={encre} trait={2.5} />
        : <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: encre }} />}
      <Text numberOfLines={1} style={{ fontFamily: sans(700), fontSize: fs[2], color: encre }}>{texte}</Text>
    </View>
  );
}

/**
 * Le gabarit commun aux cartes d'Explorer et de Culture : le halo du statut,
 * la photo (ou l'aplat de la rubrique) avec ses pastilles, la date en tuile à
 * cheval sur la photo, le titre, puis le contenu propre à chaque carte.
 *
 * Retour du 4 décembre 2026 : toute la carte ouvre la fiche, où qu'on appuie.
 * Les boutons gardent leur propre action : le Pressable le plus profond
 * l'emporte.
 */
export function GabaritCarte({ titre, onPress, halo, photo, teinte, gauche, droite, date, accentDate, children }: {
  titre: string;
  onPress: () => void;
  /** Couleur du statut principal, ou null sans halo. */
  halo: string | null;
  photo: string | null;
  /** L'aplat derrière la photo, visible quand il n'y en a pas. */
  teinte: string;
  gauche: React.ReactNode;
  droite?: React.ReactNode;
  /** Les trois lignes de la tuile (« SAM », « 15 », « nov. ») et sa lecture à voix haute. */
  date: { haut: string; jour: string; mois: string; lecture: string };
  accentDate: string;
  children: React.ReactNode;
}) {
  const { c } = useTheme();
  // L'adresse en échec, et non un simple booléen : une image remplacée
  // depuis retente sa chance.
  const [photoKo, setPhotoKo] = useState<string | null>(null);
  return (
    // Le halo est porté par une enveloppe : la carte coupe ce qui dépasse
    // (overflow), et couperait aussi la lueur.
    <View style={[{ borderRadius: rayon.carte, marginBottom: espace.entreCartes }, halo ? haloStatut(halo) : null]}>
    <CarteRefonte style={{ padding: 0, gap: 0, borderRadius: halo ? rayon.carte - 2 : rayon.carte, overflow: 'hidden', marginBottom: 0 }}>
      <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={titre} accessibilityHint="Ouvre la fiche de l'événement">
      <View style={{ height: HAUTEUR_MEDIA, backgroundColor: teinte, overflow: 'hidden' }}>
        {photo && photoKo !== photo ? (
          <Photo uri={photo} onError={() => setPhotoKo(photo)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        ) : null}
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          {gauche}
          {droite}
        </View>
      </View>

      {/* La date en tuile, à cheval sur la photo. */}
      <View
        accessible accessibilityLabel={date.lecture}
        style={{
          position: 'absolute', left: espace.carte, top: HAUTEUR_MEDIA - TUILE_DATE.hauteur / 2,
          width: TUILE_DATE.largeur, height: TUILE_DATE.hauteur, borderRadius: 14,
          backgroundColor: c.blanc, borderWidth: 1, borderColor: c.line2,
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Text style={{ fontFamily: sans(700), fontSize: fs[1], color: accentDate, textTransform: 'uppercase', lineHeight: 13 }}>{date.haut}</Text>
        <Text style={{ fontFamily: sans(700), fontSize: 22, color: c.noir, lineHeight: 25 }}>{date.jour}</Text>
        <Text style={{ fontFamily: sans(500), fontSize: fs[1], color: c.gris, lineHeight: 13 }}>{date.mois}</Text>
      </View>

      <View style={{ paddingHorizontal: espace.carte, paddingBottom: espace.carte, paddingTop: TUILE_DATE.hauteur / 2 + 8, gap: 10 }}>
        <Text numberOfLines={2} style={{ fontFamily: sans(700), fontSize: TITRE_CARTE, lineHeight: TITRE_CARTE * 1.2, letterSpacing: -0.02 * TITRE_CARTE, color: c.noir }}>{titre}</Text>
        {children}
      </View>
      </Pressable>
    </CarteRefonte>
    </View>
  );
}

/** Les trois lignes de la tuile de date, pour un jour donné. */
export function dateTuile(iso: string) {
  return { haut: dateFr(iso, 'D'), jour: dateFr(iso, 'j'), mois: dateFr(iso, 'M'), lecture: dateFr(iso, 'l j F') };
}

/** Le lieu puis l'heure, en texte seul : le nom du lieu se coupe, pas l'heure. */
export function LieuEtHeure({ lieu, detail }: { lieu: string; detail: string | null }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>
      <T taille={fs[3]} couleur={c.gris} numberOfLines={1} style={{ flexShrink: 1 }}>{lieu}</T>
      {detail ? <T taille={fs[3]} couleur={c.gris} numberOfLines={1} style={{ flexShrink: 0 }}>{`, ${detail}`}</T> : null}
    </View>
  );
}

/** « Plus que N places » et sa jauge, passé SEUIL_RARETE et sans ami inscrit ; rien sinon. */
export function RareteCarte({ places, amis }: { places: Evenement['places']; amis: boolean }) {
  const { c } = useTheme();
  const { quota, inscrits, restantes, complet } = places;
  const pct = quota > 0 ? Math.round((inscrits / quota) * 100) : 0;
  if (amis || quota <= 0 || complet || pct < SEUIL_RARETE || restantes === null || restantes <= 0) return null;
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`Plus que ${restantes} places`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T taille={fs[3]} poids={700} couleur={ORANGE_RARETE}>{`Plus que ${restantes} place${restantes > 1 ? 's' : ''}`}</T>
        <T taille={fs[3]} couleur={c.gris} style={{ fontVariant: ['tabular-nums'] }}>{`${inscrits}/${quota}`}</T>
      </View>
      <Jauge pourcentage={pct} piste={c.surface2} remplissage={ORANGE_RARETE} />
    </View>
  );
}

/** La pastille sombre posée sur la photo, à droite (musique, catégorie). */
export function PastilleMedia({ libelle, icone }: { libelle: string; icone?: NomIcone }) {
  return <Pastille icone={icone} libelle={libelle} fond="rgba(17,17,22,0.45)" encre={fixe.blanc} filet={fixe.filetMedia} style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 1 }} />;
}

function Carte({ ev, flash, onInviter }: { ev: Evenement; flash: boolean; onInviter: (ev: Evenement) => void }) {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  const { etat, libelleErreur, inscrire, fete } = useInscription(ev);
  // Une soirée commencée reste en tête du fil : sans ce contrôle, « S'inscrire »
  // restait actif et le serveur répondait « Les inscriptions sont closes ».
  const echu = useEchu((ts(ev.inscriptions_jusqu_au || ev.date_heure) || Infinity) * 1000);
  const closes = ev.inscriptions_ouvertes === false || echu;
  const inscrit = etat === 'inscrit' || etat === 'vient';
  // Trop jeune le jour de la soirée (age_autorise, v44) : le bouton le dit
  // au lieu de laisser le serveur refuser l'inscription.
  const ageRefuse = ev.age_autorise === false && !ev.deja_inscrit ? ageMinimum(ev) : null;
  // Passer de lui-même à « En cours » : une seule minuterie, posée pour
  // l'heure de début (et non un battement par seconde jusque-là). Le
  // décompte flash a sa propre horloge (PastilleFlash).
  const debut = ts(ev.date_heure);
  const fin = ts(ev.fin_effective ?? ev.date_fin ?? null);
  const commence = useEchu(debut * 1000);
  const termine = useEchu(fin ? fin * 1000 : Infinity);
  const enCours = ev.en_cours || (commence && !termine);
  // Flash, en cours, à la une : la pastille et le halo de la carte.
  const statuts = statutsCarte({ flash: flash && !!ev.flash_expiry, enCours, sponsorise: !!ev.sponsorise });
  const halo = statuts[0] ? STATUTS[statuts[0]].couleur : null;
  const ouvrir = () => router.push({ pathname: '/evenement/[id]', params: { id: String(ev.id) } });

  // Sans photo du lieu, l'aplat de la rubrique : le même que la fiche.
  const teinte = useRubrique(rubriqueEvenement(ev)).accent;
  // L'heure de début seule : la plage complète est dans la fiche, et le nom
  // du lieu passe avant.
  const plage = heure(ev.date_heure);

  const { inscrits, complet } = ev.places;
  const amis = ev.amis.nb > 0 && ev.amis.prenoms.length > 0;

  return (
    <GabaritCarte
      titre={ev.titre}
      onPress={ouvrir}
      halo={halo}
      photo={ev.etablissement.couverture ?? null}
      teinte={teinte}
      date={dateTuile(ev.date_heure)}
      accentDate={bleu.accent}
      gauche={statuts.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexShrink: 1 }}>
          {statuts.slice(0, 2).map((s) => (s === 'flash' && ev.flash_expiry
            ? <PastilleFlash key={s} expiry={ts(ev.flash_expiry)} />
            : <PastilleStatut key={s} statut={s} />))}
        </View>
      ) : <PastilleAVenir petite />}
      droite={ev.style_musique ? <PastilleMedia icone="musique" libelle={libelleStyle(ev.style_musique)} /> : null}
    >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -4 }}>
          <LieuEtHeure lieu={ev.etablissement.nom} detail={plage} />
          <BoutonSuivreLieu etabId={ev.etablissement.id} suivi={ev.etablissement.suivi} />
        </View>

        {/* Les inscrits visibles (amis d'abord), cliquables ; un ancien
            serveur sans aperçu garde « Nathan et 3 potes y vont ». */}
        {ev.inscrits_apercu ? null : amis ? <QuiYVa prenoms={ev.amis.prenoms} nb={ev.amis.nb} personnes={ev.amis.personnes} fond={c.blanc} /> : null}

        <RareteCarte places={ev.places} amis={amis} />

        {/* Qui y va, en version courte (« Léa +41 »), sur la même ligne que
            les actions rangées à droite : une ligne de moins par carte. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {ev.inscrits_apercu ? (
              <LigneInscrits compacte apercu={ev.inscrits_apercu} total={inscrits} moi={ev.deja_inscrit} evenementId={ev.id} titre={ev.titre} fond={c.blanc} />
            ) : null}
          </View>
          <BoutonContour iconeSeule libelle="Inviter" icone="ajout-personne" onPress={() => onInviter(ev)} />
          <BoutonAction
            fin
            {...libelleBoutonCarte({ inscrit, complet, closes, ageRefuse, libelleErreur })}
            accent={bleu.accent}
            fait={inscrit}
            chargement={etat === 'attente'}
            onPress={inscrire}
            confettis={fete}
          />
        </View>
    </GabaritCarte>
  );
}

// ─── Commun ─────────────────────────────────────────────────────────────────

/** Libellés des styles de musique, reçus avec le fil (libelleStyleMusique()). */
let STYLES: Record<string, string> = {};
export function enregistrerStyles(liste: { code: string; libelle: string }[]) {
  STYLES = Object.fromEntries(liste.map((s) => [s.code, s.libelle]));
}
export function libelleStyle(code: string) {
  return STYLES[code] ?? code;
}

/** « BDE Info », « BDE Info et Le Comptoir » : les co-organisateurs d'un événement. */
export function nomsCollaborateurs(liste: { nom: string }[]) {
  const noms = liste.map((c) => c.nom);
  return noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}` : noms[0] ?? '';
}

/**
 * @param accent   Conservé pour les appelants : toutes les cartes ont la même allure.
 * @param premiere Conservé pour les appelants ; le compte à rebours est dans la fiche.
 */
export const CarteEvenement = React.memo(function CarteEvenement({ ev, premiere: _premiere, accent: _accent = false, onInviter }: {
  ev: Evenement; premiere: boolean; accent?: boolean;
  /** Reçoit l'événement : l'écran passe une seule fonction stable, et la carte mémoïsée ne se redessine pas à chaque rendu du fil. */
  onInviter: (ev: Evenement) => void;
}) {
  const [instant] = useState(() => Date.now() / 1000);
  const flash = ev.is_flash && ts(ev.flash_expiry) > instant;
  return <Carte ev={ev} flash={flash} onInviter={onInviter} />;
});

export { BoutonSuivreLieu };
