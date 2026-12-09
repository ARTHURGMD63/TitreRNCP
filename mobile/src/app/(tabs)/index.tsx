/**
 * Le hub étudiant — explore.php.
 *
 * En-tête : le logo, la recherche et la cloche, puis « Les bons plans [du
 * moment.] ». Une rangée de chips : Filtres, Tout, Bars, Boîtes, Restos ;
 * une seconde pour les statuts (En cours, Flash, À la une) et le tri par
 * date (PucesStatut.tsx).
 * Le panneau Filtres propose les filtres du type de lieu choisi (retour du
 * 4 décembre 2026) : thème de bar, musique de boîte, cuisine de resto ;
 * les trois à la suite sur « Tout » (FiltresExplorer.tsx). Puis les cartes —
 * la première en couleur accent —, l'état vide, « Voir plus d'événements ».
 *
 * La partie Personnes de l'ancien sélecteur Événements / Personnes vit
 * maintenant dans son propre onglet (personnes.tsx) — plus lisible qu'un
 * bascule cachée en haut d'Explorer, retrouvable directement dans la barre.
 *
 * La cloche ouvre la feuille des notifications, l'invitation sa propre
 * feuille — les deux fenêtres du site.
 */

import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { api, type CibleInvitation, type Evenement, type Notification, type OptionFiltre } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { CarteEvenement, enregistrerStyles } from '../../composants/CarteEvenement';
import { Apparition } from '../../composants/Animations';
import { BarreRecherche } from '../../composants/BarreRecherche';
import { EnTeteApp, rangeeChips, Tuile, useRubrique } from '../../composants/Design';
import { nbFiltres, PanneauFiltresExplorer, type ChoixFiltres } from '../../composants/FiltresExplorer';
import { Chargement, Contenu, EnTete, EcranListe, Erreur } from '../../composants/Ecran';
import { LienFleche, Pilule } from '../../composants/Elements';
import { PucesStatut } from '../../composants/PucesStatut';
import { RangeeDefilante } from '../../composants/RangeeDefilante';
import { Feuille } from '../../composants/Feuille';
import { Icone } from '../../composants/Icone';
import { ElementNotification, FeuilleInvitation, FermerFeuille, NotificationsVides, SurtitreFeuille } from '../../composants/Social';
import { Display, T, TitreEcran } from '../../composants/Texte';
import { ts } from '../../format';
import { useChargementAuRetour } from '../../fraicheur';
import { ajouterSansDoublon } from '../../listes';
import type { StatutCarte } from '../../regles';
import { useJeton } from '../../session';
import { espace, fs, gutter, lh, rayon } from '../../theme';
import { useTheme } from '../../useTheme';

const TYPES = [
  { code: 'all', libelle: 'Tout' },
  { code: 'pour-moi', libelle: 'Pour moi' },
  { code: 'bar', libelle: 'Bars' },
  { code: 'boite', libelle: 'Boîtes' },
  { code: 'resto', libelle: 'Restos' },
];

export default function Hub() {
  const { c } = useTheme();
  const bleu = useRubrique('bleu');
  const jeton = useJeton();
  const [panneau, setPanneau] = useState(false);

  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [q, setQ] = useState('');
  const [cherche, setCherche] = useState(false);
  // Le numéro de la dernière requête : une réponse plus ancienne, arrivée
  // après une frappe plus récente, est ignorée au lieu d'écraser la liste.
  const derniere = useRef(0);

  const [type, setType] = useState('all');
  const [musique, setMusique] = useState('');
  // Thème de bar ou cuisine de resto (v48) : l'ambiance du lieu.
  const [ambiance, setAmbiance] = useState('');
  // Statut (en cours, flash, à la une) et tri par date : la rangée de puces
  // sous les types de lieu.
  const [statut, setStatut] = useState<StatutCarte | ''>('');
  const [parDate, setParDate] = useState(false);
  const [themesBar, setThemesBar] = useState<OptionFiltre[]>([]);
  const [typesResto, setTypesResto] = useState<OptionFiltre[]>([]);
  // Pages déjà affichées : la suite se demande seule (?tranche=1), un
  // rechargement redemande tout d'un coup (liste cumulée).
  const pageE = useRef(1);
  const [evenements, setEvenements] = useState<Evenement[] | null>(null);
  const [styles, setStyles] = useState<{ code: string; libelle: string }[]>([]);
  const [resteE, setResteE] = useState(false);

  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);
  const [chargeSuite, setChargeSuite] = useState(false);

  // ── Cloche ──
  const [notifs, setNotifs] = useState<{ a_traiter: number; items: Notification[] } | null>(null);
  const [cloche, setCloche] = useState(false);
  const [invitation, setInvitation] = useState<{ type: CibleInvitation; id: number; nom: string } | null>(null);

  const chargerNotifs = useCallback(async () => {
    try { setNotifs(await api.notifications(jeton)); } catch { /* la cloche reste telle quelle */ }
  }, [jeton]);

  const charger = useCallback(async () => {
    const numero = ++derniere.current;
    try {
      setErreur(null);
      const r = await api.evenements(jeton, { type, musique, ambiance: ambiance || undefined, statut: statut || undefined, tri: parDate ? 'date' : undefined, q, pe: pageE.current });
      if (numero !== derniere.current) return;
      enregistrerStyles(r.filtres.styles_musique);
      setStyles(r.filtres.styles_musique);
      setThemesBar(r.filtres.themes_bar ?? []);
      setTypesResto(r.filtres.types_resto ?? []);
      setEvenements(r.evenements);
      setResteE(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) {
        setRafraichit(false);
        setChargeSuite(false);
        setCherche(false);
      }
    }
  }, [jeton, type, musique, ambiance, statut, parDate, q]);

  // La page suivante seule, collée à la suite : chaque « Voir plus » ne
  // retélécharge plus toute la liste.
  const chargerSuite = useCallback(async () => {
    if (chargeSuite) return;
    setChargeSuite(true);
    const numero = ++derniere.current;
    const page = pageE.current + 1;
    try {
      const r = await api.evenements(jeton, { type, musique, ambiance: ambiance || undefined, statut: statut || undefined, tri: parDate ? 'date' : undefined, q, pe: page, tranche: 1 });
      if (numero !== derniere.current) return;
      pageE.current = page;
      setEvenements((liste) => ajouterSansDoublon(liste ?? [], r.evenements));
      setResteE(r.pagination.a_suivre);
    } catch (e) {
      if (numero === derniere.current) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    } finally {
      if (numero === derniere.current) setChargeSuite(false);
    }
  }, [jeton, type, musique, ambiance, statut, parDate, q, chargeSuite]);

  // Au retour sur l'onglet : rechargé si un pass a pu changer (une écriture
  // depuis, par exemple un pass annulé dans l'onglet Pass) ou passé une
  // minute, et non plus à chaque changement d'onglet.
  useChargementAuRetour(charger);
  useChargementAuRetour(chargerNotifs);

  // Une seule fonction pour toutes les cartes : la carte mémoïsée ne se
  // redessine pas à chaque rendu du fil.
  const inviter = useCallback((e: Evenement) => setInvitation({ type: 'event', id: e.id, nom: e.titre }), []);

  const filtreActif = type !== 'all' || musique !== '' || ambiance !== '' || statut !== '' || q !== '';

  // Changer de type de lieu retire les filtres qui ne le concernent pas : un
  // thème de bar n'a pas de sens sur les restos, la musique est celle des boîtes.
  const choisirType = (t: string) => {
    setType(t);
    if (t === 'bar' || t === 'resto') {
      setMusique('');
      const catalogue = t === 'bar' ? themesBar : typesResto;
      if (ambiance && !catalogue.some((o) => o.code === ambiance)) setAmbiance('');
    } else if (t === 'boite') {
      setAmbiance('');
    }
    pageE.current = 1;
    setEvenements(null);
  };
  const appliquerFiltres = (choix: ChoixFiltres) => {
    setMusique(choix.musique);
    setAmbiance(choix.ambiance);
    pageE.current = 1;
    setEvenements(null);
  };
  const choisirStatut = (s: StatutCarte | '') => { setStatut(s); pageE.current = 1; setEvenements(null); };
  const choisirParDate = (v: boolean) => { setParDate(v); pageE.current = 1; setEvenements(null); };
  const nbActifs = nbFiltres({ ambiance, musique });
  const libelleActif = [
    [...themesBar, ...typesResto].find((o) => o.code === ambiance)?.libelle,
    styles.find((st) => st.code === musique)?.libelle,
  ].filter(Boolean).join(', ');
  // La liste déjà affichée reste à l'écran pendant la recherche : pas de
  // clignotement à chaque lettre, seule la loupe tourne.
  const chercher = (terme: string) => {
    if (terme === q) return;
    setCherche(true);
    setQ(terme);
    pageE.current = 1;
  };
  // Fermer la recherche la retire : la liste ne reste pas filtrée en cachette.
  const basculerRecherche = () => {
    if (rechercheOuverte) { setSaisie(''); chercher(''); }
    setRechercheOuverte(!rechercheOuverte);
  };
  const toutVoir = () => { setSaisie(''); setQ(''); setRechercheOuverte(false); setStatut(''); setParDate(false); choisirType('all'); appliquerFiltres({ ambiance: '', musique: '' }); };

  // La première carte flash porte le compte à rebours ($firstCard).
  const [instant] = useState(() => Date.now() / 1000);
  const premiereFlash = evenements?.find((e) => e.is_flash && ts(e.flash_expiry) > instant)?.id;

  // Ce qui précède les cartes, ce qui s'affiche sans carte, et la suite.
  const entete = (
    <>
      <EnTete style={{ paddingBottom: 4 }}>
        <Apparition index={0}>
          <EnTeteApp
            onRecherche={basculerRecherche}
            rechercheOuverte={rechercheOuverte}
            onNotifications={() => { setCloche(true); void chargerNotifs(); }}
            nonLues={!!notifs?.a_traiter}
          />
        </Apparition>
        <Apparition index={1}>
          <TitreEcran avant="Les bons plans" surligne="du moment." style={{ marginBottom: 16 }} />
        </Apparition>

        {rechercheOuverte ? (
          <View style={{ marginBottom: 16 }}>
            <BarreRecherche
              valeur={saisie}
              onChange={setSaisie}
              onChercher={chercher}
              chargement={cherche}
              placeholder="Une soirée, un lieu, un bar..."
              accessibilityLabel="Chercher une soirée ou un lieu"
            />
          </View>
        ) : null}
      </EnTete>

      <Apparition index={2}>
        <RangeeDefilante style={{ marginBottom: 10 }} contentContainerStyle={rangeeChips}>
          {/* Les filtres du type de lieu choisi ; la chip compte ceux qui
              sont actifs. */}
          <Pilule
            libelle={nbActifs ? `Filtres (${nbActifs})` : 'Filtres'}
            icone="reglages"
            contour
            actif={false}
            onPress={() => setPanneau(true)}
            accessibilityLabel={nbActifs ? `Filtres : ${libelleActif}` : 'Filtres'}
          />
          {TYPES.filter((t) => t.code !== 'pour-moi').map((t) => (
            <Pilule
              key={t.code}
              libelle={t.libelle}
              actif={type === t.code}
              onPress={() => choisirType(t.code)}
            />
          ))}
        </RangeeDefilante>
        <RangeeDefilante style={{ marginBottom: 20 }} contentContainerStyle={rangeeChips}>
          <PucesStatut statut={statut} onStatut={choisirStatut} parDate={parDate} onParDate={choisirParDate} />
        </RangeeDefilante>
      </Apparition>

      {/* Comme les rubriques de Sport : deux tuiles. « Pour moi » est le
          même filtre qu'avant (le retoucher revient à « Tout ») ; « Carte »
          reste une action qui ouvre la carte. */}
      <Apparition index={3}>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: gutter, marginBottom: 20 }}>
          <Tuile
            icone="etoile-fine"
            libelle="Pour moi"
            actif={type === 'pour-moi'}
            onPress={() => choisirType(type === 'pour-moi' ? 'all' : 'pour-moi')}
            style={{ flex: 1 }}
          />
          <Tuile icone="epingle" libelle="Carte" droite="chevron-d" onPress={() => router.push('/carte')} style={{ flex: 1 }} />
        </View>
      </Apparition>
    </>
  );

  const vide = erreur ? <Erreur message={erreur} onReessayer={charger} /> : evenements === null ? <Chargement /> : (
    <Contenu>
      <View style={{ backgroundColor: c.blanc, borderRadius: rayon.carte, ...espace.vide, alignItems: 'center', marginBottom: espace.entreCartes }}>
        <View style={{ marginBottom: 14 }}><Icone nom={filtreActif ? 'loupe' : 'vide'} taille={24} couleur={c.gris} /></View>
        <Display taille={fs[6]} interligne={lh.tight} style={{ marginBottom: 6, textAlign: 'center', letterSpacing: -0.02 * fs[6] }}>
          {filtreActif ? 'Aucun résultat' : 'Rien de prévu pour le moment'}
        </Display>
        <T taille={fs[3]} poids={500} couleur={c.grisFonce} interligne={lh.snug} style={{ textAlign: 'center', maxWidth: 290 }}>
          {filtreActif
            ? (q ? `Rien pour « ${q} ». Vérifie l'orthographe ou essaie un autre mot.` : 'Aucun événement ne correspond à ce filtre. Essaie-en un autre.')
            : "Les établissements n'ont pas encore publié de soirée près de toi. En attendant, suis des personnes pour voir où elles sortent, ou explore la culture et le sport."}
        </T>
        {filtreActif ? (
          <Bouton libelle="Voir tous les événements" onPress={toutVoir} style={{ marginTop: 20, alignSelf: 'center' }} />
        ) : (
          <View style={{ marginTop: 20, gap: 10, alignSelf: 'stretch' }}>
            <Bouton libelle="Trouver des gens à suivre" icone="personnes" plein onPress={() => router.navigate('/personnes')} />
            <Bouton libelle="Voir la culture" icone="musee" variante="contour" plein onPress={() => router.navigate('/(tabs)/culture')} />
          </View>
        )}
      </View>
    </Contenu>
  );

  const pied = !erreur && evenements?.length && resteE ? (
    <Contenu>
      <Bouton libelle="Voir plus d'événements" variante="contour" plein chargement={chargeSuite} onPress={() => { void chargerSuite(); }} style={{ marginTop: 4 }} />
    </Contenu>
  ) : <View style={{ height: 24 }} />;

  // Seules les quatre premières cartes entrent en cascade : la suite
  // apparaît au défilement, une animation par carte n'y apporterait rien.
  const rendu = useCallback((e: Evenement, i: number) => {
    const carte = <CarteEvenement ev={e} accent={i === 0} premiere={e.id === premiereFlash} onInviter={inviter} />;
    return i < 4 ? <Apparition index={4 + i}>{carte}</Apparition> : carte;
  }, [premiereFlash, inviter]);

  return (
    <EcranListe
      donnees={erreur ? [] : evenements ?? []}
      rendu={rendu}
      cle={(e) => String(e.id)}
      gouttiere
      entete={entete}
      vide={vide}
      pied={pied}
      rafraichit={rafraichit}
      onRafraichir={() => { setRafraichit(true); void charger(); void chargerNotifs(); }}
      horsDefilement={
        <>
          <Feuille visible={cloche} onClose={() => setCloche(false)}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
              <View style={{ flex: 1 }}>
                <SurtitreFeuille>Notifications</SurtitreFeuille>
                <Display taille={fs[6]}>{notifs?.a_traiter ? `${notifs.a_traiter} à traiter` : 'Quoi de neuf'}</Display>
                <LienFleche
                  libelle="Tout voir"
                  onPress={() => { setCloche(false); router.navigate('/notifications'); }}
                  style={{ marginTop: 2 }}
                />
              </View>
              <FermerFeuille onPress={() => setCloche(false)} />
            </View>
            <View style={{ gap: 8 }}>
              {(notifs?.items ?? []).map((n, i) => (
                <ElementNotification
                  key={`${n.type}-${n.ts}-${i}`}
                  n={n}
                  onTraitee={() => {
                    setNotifs((s) => s && { a_traiter: Math.max(0, s.a_traiter - 1), items: s.items.filter((x) => x !== n) });
                    void chargerNotifs();
                    // Une invitation acceptée inscrit à la soirée : sa carte
                    // du fil doit passer à « Inscrit ».
                    if (n.type === 'invitation') void charger();
                  }}
                />
              ))}
              {notifs && notifs.items.length === 0 ? (
                <NotificationsVides onLien={() => { setCloche(false); router.navigate('/personnes'); }} />
              ) : null}
            </View>
          </Feuille>
          <FeuilleInvitation cible={invitation} onClose={() => setInvitation(null)} />
          <PanneauFiltresExplorer
            visible={panneau}
            onClose={() => setPanneau(false)}
            type={type}
            themesBar={themesBar}
            musiques={styles}
            typesResto={typesResto}
            valeur={{ ambiance, musique }}
            onAppliquer={appliquerFiltres}
            accent={bleu.accent}
          />
        </>
      }
    />
  );
}
