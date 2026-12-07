/**
 * Sport — l'onglet de l'univers sport, dôme pour l'accent.
 *
 * « Ne fais pas / de sport tout seul. », puis :
 *   - les filtres par sport (Tout, Padel, Tennis…), et le panneau Filtres :
 *     niveau, et distance (1 à 20 km) autour d'un point posé sur la carte ;
 *   - « Mes parties » quand j'en ai, en tête : c'est ce qui me concerne ;
 *   - quatre rubriques :
 *       Parties à compléter : des étudiants ont réservé un terrain et ouvert
 *         les places restantes aux inconnus ;
 *       Terrains libres : les créneaux que les clubs ont mis en ligne ;
 *       Clubs : les événements des clubs (tournois, stages…) ;
 *       Mes abonnements : les événements d'étudiants que je peux voir —
 *         ceux des personnes qui m'ont accepté, et ceux des associations.
 *   Le niveau trie les parties et les événements d'étudiants ; les
 *   compteurs des tuiles comptent ce que la liste montre vraiment.
 *
 * Tout vient d'un seul appel (api/v1/sport.php). Créer un événement est
 * gratuit et le réserve à mes abonnés (sport_squad.php).
 *
 * Retour du 4 décembre 2026 : deux espaces, en tête de l'onglet.
 *   - « Clubs » : les événements des clubs sportifs (ASM, Clermont Foot...),
 *     construits comme Explorer : mêmes cartes, toute la carte ouvre la
 *     fiche, inscrits en photos, « Inviter » et « S'inscrire »
 *     (evenements.php?type=sport) ;
 *   - « Entre étudiants » : les parties, les terrains libres et les
 *     événements créés par les étudiants, visibles de leurs abonnés.
 */

import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { actions, api, ErreurApi, type CibleInvitation, type Creneau, type Evenement, type ReponseSport, type Squad } from '../../api';
import { CarteEvenement } from '../../composants/CarteEvenement';
import { FeuilleInvitation } from '../../composants/Social';
import { FeuilleSignalementEvenement, type CibleSignalement } from '../../composants/Signalement';
import { ajouterSansDoublon } from '../../listes';
import { NIVEAUX_SQUAD, SPORTS, TYPES_SQUAD } from '../../catalogue';
import { Apparition, PressableAnime } from '../../composants/Animations';
import { Bouton } from '../../composants/Bouton';
import { AvatarsEmpiles, EnTeteApp, Pastille, rangeeChips, Tuile, useRubrique } from '../../composants/Design';
import { Chargement, Contenu, EnTete, EcranListe, Erreur } from '../../composants/Ecran';
import { Pilule, Segments, Separateur } from '../../composants/Elements';
import { RangeeDefilante } from '../../composants/RangeeDefilante';
import { Feuille } from '../../composants/Feuille';
import { FiltresSport, type FiltreDistance } from '../../composants/FiltresSport';
import { Case, Champ, ChampDate, isoDateHeure, Selecteur } from '../../composants/Formulaire';
import { Icone, type NomIcone } from '../../composants/Icone';
import { CarteCreneau, VideSport } from '../../composants/Sport';
import { Display, Mono, T, TitreEcran, TitreSection } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { confirmer } from '../../confirmer';
import { useChargementAuRetour } from '../../fraicheur';
import { court, dateFr } from '../../format';
import { libelleVisibilite, niveauCompatible } from '../../regles';
import { useJeton, useSession } from '../../session';
import { espace, fixe, fs, gutter, hauteurBouton, rayon, sans, taille } from '../../theme';
import { useTheme } from '../../useTheme';

type Rubrique = 'parties' | 'terrains' | 'abonnements';

/** Les événements de club ont leur propre espace (« Clubs ») depuis le 2026-12-04. */
const RUBRIQUES: { code: Rubrique; libelle: string }[] = [
  { code: 'parties', libelle: 'Parties à compléter' },
  { code: 'terrains', libelle: 'Terrains libres' },
  { code: 'abonnements', libelle: 'Mes abonnements' },
];

type EspaceSport = 'clubs' | 'etudiants';

const NIVEAUX = [
  { code: 'tous', libelle: 'Tous niveaux' },
  { code: 'debutant', libelle: 'Débutant' },
  { code: 'inter', libelle: 'Inter.' },
  { code: 'avance', libelle: 'Avancé' },
];

/** Les icônes des tuiles de rubrique et des chips de sport. */
const ICONES_RUBRIQUE: Record<Rubrique, NomIcone> = {
  parties: 'ajout-personne',
  terrains: 'terrain',
  abonnements: 'personnes',
};

function ouvrirCreneau(id: number) {
  router.push({ pathname: '/creneau/[id]', params: { id: String(id) } });
}

/** Un élément de la liste de la rubrique ouverte. */
type ElementSport =
  | { genre: 'creneau'; cle: string; cr: Creneau }
  | { genre: 'club'; cle: string; ev: Evenement }
  | { genre: 'squad'; cle: string; s: Squad };

function cleSport(e: ElementSport): string {
  return e.cle;
}

// ─── Événement d'étudiant (squad) ───────────────────────────────────────────

const CarteSquad = React.memo(function CarteSquad({ s, onGerer, onSignaler }: { s: Squad; onGerer: (id: number) => void; onSignaler: (s: Squad) => void }) {
  const { c } = useTheme();
  const sport = useRubrique('sport');
  const jeton = useJeton();
  const toast = useToast();
  const [rejoint, setRejoint] = useState(false);
  const [attente, setAttente] = useState(false);
  const [membres, setMembres] = useState(s.places.membres);
  // La liste rechargée a le dernier mot : sans cela, la carte gardait la
  // coche après un départ fait depuis le Pass (impossible de revenir), et
  // un compteur « 3/10 » à côté de « Complet ».
  const [vu, setVu] = useState({ membres: s.places.membres, deja: s.deja_membre });
  if (vu.membres !== s.places.membres || vu.deja !== s.deja_membre) {
    setVu({ membres: s.places.membres, deja: s.deja_membre });
    setMembres(s.places.membres);
    setRejoint(false);
  }
  const complet = membres >= s.places.quota;

  async function rejoindre() {
    if (attente) return;
    setAttente(true);
    try {
      const rep = await actions.rejoindreSquad(jeton, s.id);
      setRejoint(true);
      if (rep.membres) setMembres(rep.membres);
      toast('Tu participes !', 'success');
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setAttente(false);
    }
  }

  const cta = (libelle: string | null, style: object, couleur: string, props: { onPress?: () => void; disabled?: boolean; chargement?: boolean; icone?: 'check' | 'engrenage' | 'fleche-d' }) => (
    <PressableAnime
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={libelle ?? 'Inscrit'}
      accessibilityState={{ disabled: !!props.disabled, busy: !!props.chargement }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: hauteurBouton.fin, minWidth: hauteurBouton.fin, justifyContent: 'center', paddingHorizontal: 14, borderRadius: rayon.sm, borderWidth: 1, borderColor: 'transparent' }, style]}
    >
      {props.chargement ? <ActivityIndicator size="small" color={couleur} style={{ width: 14, height: 14 }} />
        : props.icone ? <Icone nom={props.icone} taille={14} couleur={couleur} trait={props.icone === 'check' ? 2.5 : 2} /> : null}
      {libelle ? <Text style={{ fontFamily: sans(600), fontSize: fs[4], color: couleur }}>{libelle}</Text> : null}
    </PressableAnime>
  );

  return (
    <View style={{ borderRadius: rayon.carte, padding: espace.carte, marginBottom: espace.entreCartes, backgroundColor: c.blanc, gap: espace.ecart }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Pastille libelle={NIVEAUX_SQUAD[s.niveau] ?? s.niveau} fond={sport.doux} encre={sport.texteDoux} />
        <Pastille libelle={dateFr(s.date_heure, 'D j M à H\\hi')} fond={c.noir} encre={c.surEncre} style={{ flexShrink: 1 }} />
      </View>

      <View style={{ gap: 1 }}>
        <Text style={{ fontFamily: sans(600), fontSize: 10, letterSpacing: 0.06 * 10, textTransform: 'uppercase', color: c.gris, marginTop: 2 }}>
          {TYPES_SQUAD[s.type] ?? s.type},{' '}
          <Text style={{ color: s.visibilite === 'public' ? c.gris : c.succes }}>
            {s.cree_par_association ? 'Association' : libelleVisibilite(s.visibilite)}
          </Text>
        </Text>
        <Text numberOfLines={2} style={{ fontFamily: sans(700), fontSize: taille.titreCarte, lineHeight: taille.titreCarte * 1.2, letterSpacing: -0.02 * taille.titreCarte, color: c.noir }}>{s.titre}</Text>
        {/* L'auteur ouvre son profil (le suivre, le bloquer, le signaler). */}
        <T taille={fs[3]} couleur={c.gris} numberOfLines={1} style={{ marginTop: 2 }}>
          {s.est_createur ? 'Ton événement' : (
            <Text
              onPress={() => router.push({ pathname: '/etudiant/[id]', params: { id: String(s.createur.id) } })}
              accessibilityRole="link"
              style={{ fontFamily: sans(600), color: c.grisFonce, textDecorationLine: 'underline' }}
            >
              {`Par ${court(s.createur.prenom, s.createur.nom)}`}
            </Text>
          )}{s.lieu ? `, ${s.lieu}` : ''}
        </T>
        {s.description ? <T taille={fs[3]} couleur={c.gris} numberOfLines={2}>{Array.from(s.description).slice(0, 80).join('')}{Array.from(s.description).length > 80 ? '…' : ''}</T> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 10, marginTop: 2, borderTopWidth: 1, borderTopColor: c.grisClair }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <AvatarsEmpiles personnes={s.membres.slice(0, 3).map((m, i) => ({ cle: `${m.prenom}${i}`, prenom: m.prenom }))} fond={c.blanc} taille={22} />
          <T taille={fs[3]} couleur={c.gris}>{membres}/{s.places.quota}</T>
          {s.est_createur ? null : (
            <Pressable onPress={() => onSignaler(s)} accessibilityRole="button" accessibilityLabel={`Signaler l'événement ${s.titre}`}
              hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
              <Text style={{ fontFamily: sans(600), fontSize: fs[2], color: c.gris, textDecorationLine: 'underline' }}>Signaler</Text>
            </Pressable>
          )}
        </View>

        {s.est_createur
          ? cta('Gérer', { backgroundColor: 'transparent', borderColor: c.line2 }, c.noir, { onPress: () => onGerer(s.id), icone: 'engrenage' })
          : s.deja_membre
            ? cta('Inscrit', { backgroundColor: c.surface2 }, c.grisFonce, { disabled: true, icone: 'check' })
            : rejoint
              ? cta(null, { backgroundColor: sport.accent }, fixe.blanc, { disabled: true, icone: 'check' })
              : complet
                ? cta('Complet', { backgroundColor: c.surface2 }, c.grisFonce, { disabled: true })
                : cta('Rejoindre', { backgroundColor: sport.accent }, fixe.blanc, { onPress: rejoindre, disabled: attente, chargement: attente })}
      </View>
    </View>
  );
});

// ─── Écran ──────────────────────────────────────────────────────────────────

export default function Sport() {
  const jeton = useJeton();
  const toast = useToast();
  const [donnees, setDonnees] = useState<ReponseSport | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [sport, setSport] = useState('');
  const [espaceSport, setEspaceSport] = useState<EspaceSport>('clubs');
  const [rubrique, setRubrique] = useState<Rubrique>('parties');
  const [invitation, setInvitation] = useState<{ type: CibleInvitation; id: number; nom: string } | null>(null);
  const [niveau, setNiveau] = useState('tous');
  const [distance, setDistance] = useState<FiltreDistance | null>(null);

  const [creation, setCreation] = useState(false);
  const [gestion, setGestion] = useState<number | null>(null);
  // Un participant retiré depuis la feuille : la liste se recharge à la fermeture.
  const gestionModifiee = useRef(false);
  const [panneau, setPanneau] = useState(false);
  const accent = useRubrique('sport');

  // Le numéro de la dernière requête : en touchant Padel puis Tennis d'affilée,
  // la réponse Padel arrivée en retard n'écrase plus la liste Tennis.
  const derniere = useRef(0);
  // Les filtres de la liste affichée : un rechargement raté AVEC les mêmes
  // filtres garde la liste (un toast le dit) ; avec d'autres, l'ancienne
  // liste serait fausse, l'erreur la remplace.
  const filtresCharges = useRef<string | null>(null);
  const charger = useCallback(async () => {
    const numero = ++derniere.current;
    const filtres = JSON.stringify([sport, distance]);
    try {
      setErreur(null);
      const r = await api.sport(jeton, sport || undefined, distance ?? undefined);
      if (numero === derniere.current) {
        setDonnees(r);
        filtresCharges.current = filtres;
      }
    } catch (e) {
      if (numero !== derniere.current) return;
      const message = e instanceof Error ? e.message : 'Chargement impossible.';
      if (filtresCharges.current === filtres) toast(message, 'error');
      else setErreur(message);
    } finally {
      if (numero === derniere.current) setRafraichit(false);
    }
  }, [jeton, sport, distance, toast]);

  // Au retour : rechargé après une écriture (rejoindre, créer) ou passé une minute.
  useChargementAuRetour(charger);

  // ── Espace Clubs : le fil des événements de club, comme Explorer ──
  const [clubs, setClubs] = useState<Evenement[] | null>(null);
  const [erreurClubs, setErreurClubs] = useState<string | null>(null);
  const clubsCharges = useRef(false);
  const [aSignaler, setASignaler] = useState<CibleSignalement | null>(null);
  const signalerSquad = useCallback((sq: Squad) => setASignaler({ auteurId: sq.createur.id, titre: sq.titre, evenementId: sq.id }), []);
  const [resteClubs, setResteClubs] = useState(false);
  const [suiteClubs, setSuiteClubs] = useState(false);
  const pageClubs = useRef(1);
  const derniereClubs = useRef(0);
  const chargerClubs = useCallback(async () => {
    const numero = ++derniereClubs.current;
    pageClubs.current = 1;
    try {
      const r = await api.evenements(jeton, { type: 'sport', discipline: sport || undefined, pe: 1 });
      if (numero !== derniereClubs.current) return;
      setErreurClubs(null);
      clubsCharges.current = true;
      setClubs(r.evenements);
      setResteClubs(r.pagination.a_suivre);
    } catch (e) {
      // Une liste déjà là reste à l'écran et l'échec passe par un toast ;
      // sans liste, l'erreur s'affiche avec « Réessayer » (et non « aucun
      // événement », qui laissait croire qu'il n'y en avait pas).
      if (numero === derniereClubs.current) {
        const message = e instanceof Error ? e.message : 'Chargement impossible.';
        if (clubsCharges.current) toast(message, 'error');
        else setErreurClubs(message);
      }
    } finally {
      if (numero === derniereClubs.current) setRafraichit(false);
    }
  }, [jeton, sport, toast]);
  const chargerSuiteClubs = useCallback(async () => {
    if (suiteClubs) return;
    setSuiteClubs(true);
    const numero = ++derniereClubs.current;
    const page = pageClubs.current + 1;
    try {
      const r = await api.evenements(jeton, { type: 'sport', discipline: sport || undefined, pe: page, tranche: 1 });
      if (numero !== derniereClubs.current) return;
      pageClubs.current = page;
      setClubs((l) => ajouterSansDoublon(l ?? [], r.evenements));
      setResteClubs(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniereClubs.current) toast(e instanceof Error ? e.message : 'Chargement impossible.', 'error');
    } finally {
      if (numero === derniereClubs.current) setSuiteClubs(false);
    }
  }, [jeton, sport, suiteClubs, toast]);
  useChargementAuRetour(chargerClubs);
  const inviterClub = useCallback((e: Evenement) => setInvitation({ type: 'event', id: e.id, nom: e.titre }), []);

  const sports = [{ code: '', libelle: 'Tout' }, ...(donnees?.sports ?? Object.entries(SPORTS).map(([code, libelle]) => ({ code, libelle })))];
  // Le niveau trie les parties et les événements d'étudiants (les deux en
  // ont un) ; les terrains libres et les événements de club n'en ont pas.
  const parties = (donnees?.parties ?? []).filter((p) => niveauCompatible(p.niveau, niveau));
  const squads = (donnees?.squads ?? []).filter((s) => niveauCompatible(s.niveau, niveau));
  const nbFiltres = (niveau !== 'tous' ? 1 : 0) + (distance ? 1 : 0);
  const resumeFiltres = [
    niveau !== 'tous' ? `niveau : ${NIVEAUX.find((n) => n.code === niveau)?.libelle}` : null,
    distance ? `à moins de ${distance.rayon} km` : null,
  ].filter(Boolean).join(', ');
  /** Le complément des listes vides quand la distance filtre. */
  const horsZone = distance ? ` à moins de ${distance.rayon} km` : '';

  const nombre: Record<Rubrique, number> = {
    parties: parties.length,
    terrains: donnees?.libres.length ?? 0,
    abonnements: squads.length,
  };

  // Seule la rubrique ouverte passe dans la liste virtualisée : une centaine
  // de créneaux ne sont plus rendus d'un coup.
  const elements: ElementSport[] = espaceSport === 'clubs'
    ? (clubs ?? []).map((ev) => ({ genre: 'club', cle: `c${ev.id}`, ev }))
    : !donnees ? [] : rubrique === 'parties'
      ? parties.map((cr) => ({ genre: 'creneau', cle: `p${cr.id}`, cr }))
      : rubrique === 'terrains'
        ? donnees.libres.map((cr) => ({ genre: 'creneau', cle: `l${cr.id}`, cr }))
        : squads.map((sq) => ({ genre: 'squad', cle: `s${sq.id}`, s: sq }));

  const rendu = useCallback((e: ElementSport) => (
    e.genre === 'creneau' ? <CarteCreneau cr={e.cr} onPress={() => ouvrirCreneau(e.cr.id)} />
      : e.genre === 'club' ? <CarteEvenement ev={e.ev} premiere={false} onInviter={inviterClub} />
        : <CarteSquad s={e.s} onGerer={setGestion} onSignaler={signalerSquad} />
  ), [inviterClub, signalerSquad]);

  const entete = (
    <>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp
            rubrique="sport"
            // « Créer un événement » : la même feuille qu'avant, depuis l'en-tête.
            action={{ libelle: 'Créer', accessibilityLabel: 'Créer un événement', icone: 'plus', onPress: () => setCreation(true) }}
            onNotifications={() => router.navigate('/notifications')}
          />
        </Apparition>
        <Apparition index={1}>
          <TitreEcran avant="Ne fais pas de sport" surligne="tout seul." rubrique="sport" style={{ marginBottom: 16 }} />
        </Apparition>
        <Apparition index={2}>
          <Segments
            options={[{ code: 'clubs', libelle: 'Clubs' }, { code: 'etudiants', libelle: 'Entre étudiants' }]}
            valeur={espaceSport}
            onChange={setEspaceSport}
            style={{ marginBottom: 16 }}
          />
        </Apparition>
      </EnTete>

      <Apparition index={2}>
        <RangeeDefilante style={{ marginBottom: 20 }} contentContainerStyle={rangeeChips}>
          {/* Le niveau (parties à compléter seulement) et la distance sont
              dans le panneau Filtres, propres à l'espace étudiants. */}
          {espaceSport === 'etudiants' ? (
          <Pilule
            libelle={nbFiltres ? `Filtres (${nbFiltres})` : 'Filtres'}
            icone="reglages"
            contour
            actif={false}
            onPress={() => setPanneau(true)}
            accessibilityLabel={nbFiltres ? `Filtres, ${resumeFiltres}` : 'Filtres'}
          />
          ) : null}
          {espaceSport === 'etudiants' && distance ? (
            <Pilule
              libelle={`${distance.rayon} km`}
              icone="epingle"
              actif
              onPress={() => setDistance(null)}
              accessibilityLabel={`Rayon de ${distance.rayon} km, retirer`}
            />
          ) : null}
          {sports.map((s) => (
            <Pilule
              key={s.code || 'tout'}
              libelle={s.libelle}
              actif={sport === s.code}
              onPress={() => setSport(s.code)}
            />
          ))}
        </RangeeDefilante>
      </Apparition>

      {espaceSport === 'etudiants' ? (
      <Apparition index={3}>
        {/* Les rubriques en tuiles. */}
        <RangeeDefilante style={{ marginBottom: 20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: gutter }}>
          {RUBRIQUES.map((r) => (
            <Tuile
              key={r.code}
              icone={ICONES_RUBRIQUE[r.code]}
              libelle={r.libelle}
              compteur={donnees ? nombre[r.code] : undefined}
              actif={rubrique === r.code}
              accentCompteur={accent.accent}
              onPress={() => setRubrique(r.code)}
              style={{ width: 112 }}
            />
          ))}
        </RangeeDefilante>
      </Apparition>
      ) : null}

      {espaceSport === 'etudiants' && !erreur && donnees && donnees.mes_parties.length > 0 ? (
        <Contenu style={{ paddingBottom: 0 }}>
          <Apparition index={4}>
            <TitreSection style={{ marginBottom: 12 }}>Mes parties</TitreSection>
            {donnees.mes_parties.map((p) => (
              <CarteCreneau key={`m${p.id}`} cr={p} onPress={() => ouvrirCreneau(p.id)} />
            ))}
            <View style={{ height: 8 }} />
          </Apparition>
        </Contenu>
      ) : <View style={{ height: 16 }} />}
    </>
  );

  const vide = espaceSport === 'clubs' ? (clubs === null ? (
    erreurClubs
      ? <Contenu><Erreur message={erreurClubs} onReessayer={() => { setErreurClubs(null); void chargerClubs(); }} /></Contenu>
      : <Contenu><Chargement /></Contenu>
  ) : (
    <Contenu style={{ paddingTop: 0 }}>
      <VideSport titre={`Aucun événement de club${sport ? ' dans ce sport' : ''} pour le moment.`} texte="Matchs, tournois, stages et initiations des clubs apparaîtront ici." />
    </Contenu>
  )) : erreur ? <Contenu><Erreur message={erreur} onReessayer={charger} /></Contenu> : donnees === null ? <Contenu><Chargement /></Contenu> : (
    <Contenu style={{ paddingTop: 0 }}>
      {rubrique === 'parties' ? (
        <VideSport titre={`Aucune partie à compléter${niveau !== 'tous' ? ' à ce niveau' : ''}${horsZone}.`} texte="Réserve un terrain libre et ouvre les places restantes : d'autres viendront compléter." />
      ) : rubrique === 'terrains' ? (
        <VideSport titre={`Aucun terrain libre${horsZone}.`} texte="Les clubs n'ont pas encore mis de créneaux en ligne." />
      ) : (
        <VideSport
          titre={niveau !== 'tous' && donnees.squads.length > 0 ? 'Rien à ce niveau chez tes abonnements.' : 'Rien chez tes abonnements.'}
          texte="Tu vois ici les événements des personnes qui ont accepté que tu les suives."
        />
      )}
    </Contenu>
  );

  return (
    <EcranListe
      donnees={erreur && espaceSport === 'etudiants' ? [] : elements}
      rendu={rendu}
      cle={cleSport}
      gouttiere
      entete={entete}
      vide={vide}
      pied={espaceSport === 'clubs' && clubs?.length && resteClubs ? (
        <Contenu>
          <Bouton libelle="Voir plus d'événements" variante="contour" plein chargement={suiteClubs} onPress={() => { void chargerSuiteClubs(); }} style={{ marginTop: 4 }} />
        </Contenu>
      ) : <View style={{ height: 24 }} />}
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void (espaceSport === 'clubs' ? chargerClubs() : charger()); }}
      horsDefilement={
        <>
          <FeuilleInvitation cible={invitation} onClose={() => setInvitation(null)} />
          <FeuilleSignalementEvenement cible={aSignaler} onClose={() => setASignaler(null)} />
          <FeuilleCreation visible={creation} onClose={() => setCreation(false)} onCree={(m) => { toast(m, 'success'); setCreation(false); setEspaceSport('etudiants'); setRubrique('abonnements'); void charger(); }} />
          <FeuilleGestion squadId={gestion} onClose={() => { setGestion(null); if (gestionModifiee.current) { gestionModifiee.current = false; void charger(); } }} onModifie={() => { gestionModifiee.current = true; }} onSupprime={() => { setGestion(null); void charger(); }} />
          <FiltresSport
            visible={panneau}
            onClose={() => setPanneau(false)}
            niveaux={NIVEAUX}
            niveau={niveau}
            distance={distance}
            onAppliquer={(n, d) => { setNiveau(n); setDistance(d); }}
            accent={accent.accent}
          />
        </>
      }
    />
  );
}

// ─── Créer un événement ─────────────────────────────────────────────────────

function FeuilleCreation({ visible, onClose, onCree }: { visible: boolean; onClose: () => void; onCree: (message: string) => void }) {
  const { c } = useTheme();
  const jeton = useJeton();
  const { profil } = useSession();
  // Seule une association vérifiée par un administrateur publie pour tous
  // (v45) : le serveur ignore la case pour les autres, on ne la montre pas.
  const estAssociation = profil?.association_verifiee === true;
  const toast = useToast();
  const [titre, setTitre] = useState('');
  const [type, setType] = useState('running');
  const [niveau, setNiveau] = useState('tous');
  const [date, setDate] = useState<Date | null>(null);
  const [quota, setQuota] = useState('10');
  const [lieu, setLieu] = useState('');
  const [description, setDescription] = useState('');
  const [association, setAssociation] = useState(false);
  const [attente, setAttente] = useState(false);

  async function creer() {
    setAttente(true);
    try {
      const rep = await api.creerEvenementSport(jeton, {
        titre: titre.trim(), type, niveau, date_heure: date ? isoDateHeure(date) : '',
        quota: parseInt(quota, 10) || 0, lieu: lieu.trim(), description: description.trim(),
        cree_par_association: association,
      });
      setTitre(''); setDate(null); setQuota('10'); setLieu(''); setDescription(''); setAssociation(false);
      onCree(rep.message ?? 'Événement publié.');
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setAttente(false);
    }
  }

  return (
    <Feuille visible={visible} onClose={onClose}>
      <Display taille={fs[6]} style={{ marginBottom: 20 }}>Créer un événement</Display>
      <Champ etiquette="Titre" value={titre} onChangeText={setTitre} placeholder="Sortie Puy-de-Dôme" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Selecteur style={{ flex: 1 }} etiquette="Sport" valeur={type} onChange={setType}
          options={Object.entries(SPORTS).map(([valeur, libelle]) => ({ valeur, libelle }))} />
        <Selecteur style={{ flex: 1 }} etiquette="Niveau" valeur={niveau} onChange={setNiveau}
          options={NIVEAUX.map((n) => ({ valeur: n.code, libelle: n.code === 'tous' ? 'Tous' : n.libelle }))} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <ChampDate etiquette="Date & heure" mode="datetime" valeur={date} onChange={setDate} min={new Date()} />
        </View>
        <Champ style={{ flex: 1 }} etiquette="Max participants" value={quota} onChangeText={(v) => setQuota(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
      </View>
      <Champ etiquette="Lieu de rendez-vous" value={lieu} onChangeText={setLieu} placeholder="Parking Royat" />
      <Champ etiquette="Description" value={description} onChangeText={setDescription} placeholder="Détails sur la sortie..." multiligne />
      {estAssociation && (
        <Case coche={association} onChange={setAssociation} style={{ marginBottom: 12 }}>
          <T taille={fs[4]}>Créé par une association étudiante</T>
        </Case>
      )}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: c.surface2, borderRadius: rayon.md, padding: 14, marginBottom: 16 }}>
        <Icone nom={association ? 'personnes' : 'cadenas'} taille={16} couleur={c.grisFonce} />
        <T taille={fs[3]} couleur={c.grisFonce} style={{ flex: 1 }}>
          {association
            ? 'Public : un événement d’association est visible de tous les étudiants.'
            : 'Gratuit et réservé à tes abonnés : seules les personnes dont tu as accepté la demande le voient et peuvent le rejoindre.'}
        </T>
      </View>
      <Bouton libelle="Publier" variante="sport" plein chargement={attente} onPress={creer} />
      <Bouton libelle="Annuler" variante="contour" plein onPress={onClose} style={{ marginTop: 8 }} />
    </Feuille>
  );
}

// ─── Gérer mon événement ────────────────────────────────────────────────────

function FeuilleGestion({ squadId, onClose, onSupprime, onModifie }: { squadId: number | null; onClose: () => void; onSupprime: () => void; onModifie: () => void }) {
  const { c } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const [donnees, setDonnees] = useState<Awaited<ReturnType<typeof api.squadMembres>> | null>(null);
  const [suppression, setSuppression] = useState(false);

  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  const [idVu, setIdVu] = useState(squadId);
  if (squadId !== idVu) {
    setIdVu(squadId);
    setDonnees(null);
    setEchec(false);
  }

  // `actif` : la réponse tardive de l'événement A ne remplit plus la feuille
  // ouverte entre-temps pour B (un « retirer » visait alors le mauvais membre).
  React.useEffect(() => {
    if (squadId === null) return;
    let actif = true;
    api.squadMembres(jeton, squadId)
      .then((d) => { if (actif) setDonnees(d); })
      .catch(() => { if (actif) setEchec(true); });
    return () => { actif = false; };
  }, [squadId, jeton, essai]);

  async function retirer(membreId: number) {
    if (squadId === null || !(await confirmer('Retirer cette personne de l’événement ?'))) return;
    try {
      await actions.retirerMembre(jeton, squadId, membreId);
      setDonnees((d) => d && { ...d, membres: d.membres.filter((m) => m.id !== membreId) });
      onModifie();
      toast('Participant retiré', 'success');
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur', 'error');
    }
  }

  async function supprimer() {
    if (squadId === null || !(await confirmer('Veux-tu vraiment supprimer définitivement cet événement ?'))) return;
    setSuppression(true);
    try {
      await actions.supprimerSquad(jeton, squadId);
      toast('Événement supprimé', 'success');
      onSupprime();
    } catch (e) {
      toast(e instanceof ErreurApi ? e.message : 'Erreur réseau', 'error');
    } finally {
      setSuppression(false);
    }
  }

  return (
    <Feuille visible={squadId !== null} onClose={onClose}>
      <Display taille={fs[6]} style={{ marginBottom: 20 }}>Gérer mon événement</Display>
      {donnees === null ? (
        echec ? (
          <View style={{ gap: 10, alignItems: 'center', padding: 14 }}>
            <T taille={fs[4]} style={{ textAlign: 'center' }}>Impossible de charger les participants.</T>
            <Bouton libelle="Réessayer" variante="contour" onPress={() => { setEchec(false); setEssai((n) => n + 1); }} />
            <Bouton libelle="Fermer" variante="texte" onPress={onClose} />
          </View>
        ) : <T taille={fs[4]} style={{ textAlign: 'center', padding: 14 }}>Chargement...</T>
      ) : (
        <>
          <Mono accessibilityRole="header" style={{ marginBottom: 12 }}>Participants inscrits</Mono>
          <View style={{ gap: 8, marginBottom: 24 }}>
            {donnees.membres.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderWidth: 1, borderColor: c.grisClair, borderRadius: rayon.sm, backgroundColor: c.blanc }}>
                <View>
                  <T taille={fs[4]} poids={700}>{court(m.prenom, m.nom)}</T>
                  <T taille={12} couleur={c.gris}>{m.ecole || 'Étudiant'}</T>
                </View>
                {m.id === donnees.my_id ? (
                  <T taille={12} couleur={c.grisFonce} style={{ paddingRight: 8 }}>Créateur</T>
                ) : (
                  <Pressable onPress={() => retirer(m.id)} accessibilityRole="button" accessibilityLabel={`Retirer ${court(m.prenom, m.nom)}`} hitSlop={14}>
                    <Icone nom="croix" taille={16} couleur={c.surRougeClair} />
                  </Pressable>
                )}
              </View>
            ))}
          </View>
          <Separateur />
          <Bouton libelle="Supprimer définitivement l'événement" variante="alerte" plein chargement={suppression} onPress={supprimer} style={{ marginTop: 16 }} />
          <Bouton libelle="Fermer" variante="contour" plein onPress={onClose} style={{ marginTop: 8 }} />
        </>
      )}
    </Feuille>
  );
}
