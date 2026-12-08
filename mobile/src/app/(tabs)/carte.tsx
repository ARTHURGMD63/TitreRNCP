/**
 * Carte interactive des soirées — nouveauté propre à l'application, sans
 * équivalent web : explore.php liste les événements, ici on les situe.
 *
 * Un repère par soirée dont l'établissement a une position connue (réglée
 * par le partenaire dans son profil, ou déduite de son adresse — voir
 * includes/geocodage.php) : un établissement qui n'a jamais rien réglé reste
 * listé normalement dans Explorer, simplement absent d'ici.
 *
 * Le repère est une bulle : le nombre d'inscrits dans une pastille, puis le
 * nom de la soirée. La pastille prend la couleur de l'affluence (quatre
 * paliers, voir palierAffluence dans regles.ts) ; le nombre reste écrit,
 * pour ne jamais dépendre de la couleur seule. Le nom ne s'affiche que là où
 * il a la place : sur une carte dense, deux bulles voisines se réduisent à
 * leur pastille plutôt que de se recouvrir. « En cours » n'est plus une
 * couleur mais un halo qui pulse sous la pointe.
 *
 * Refonte 2026-11 (reprise le 2026-11-16) : boutons flottants, pastilles et
 * cartes du carrousel reprennent les composants des autres écrans ; les
 * repères gardent une ombre douce à eux, puisque ombre('base') ne dessine
 * plus rien et qu'une bulle plate se perd sur le fond de carte.
 *
 * Toucher un repère fait monter un carrousel de cartes en bas de l'écran.
 * Le faire glisser de gauche à droite passe à la soirée voisine (d'ouest en
 * est) et recentre la carte dessus ; toucher la carte ouvre la fiche,
 * toucher le fond de carte referme le carrousel.
 *
 * Deux appuis au plus jusqu'à la fiche (retour du 4 décembre 2026 : il en
 * fallait quatre pour un lieu à trois soirées) : toucher un repère, ou une
 * grappe, ouvre le carrousel sur ses soirées ; toucher une carte du
 * carrousel ouvre la fiche, qu'elle soit la soirée courante ou sa voisine.
 *
 * Deux soirées trop proches pour rester tapables séparément se regroupent en
 * une pastille « 3 soirées ». Le seuil suit le zoom affiché, par crans d'un
 * demi-niveau : la carte ne se redessine pas à chaque glissement du doigt,
 * seulement quand l'échelle change vraiment.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Platform, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import MapView, { PROVIDER_DEFAULT, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChargementAuRetour } from '../../fraicheur';
import { api, ErreurApi, type Evenement } from '../../api';
import { Bouton } from '../../composants/Bouton';
import { reserveBarre } from '../../composants/BarreOnglets';
import { BoutonIcone } from '../../composants/Design';
import { BoutonRetour } from '../../composants/Elements';
import { Icone } from '../../composants/Icone';
import { T } from '../../composants/Texte';
import { useToast } from '../../composants/Toast';
import { libellesAffluence } from '../../regles';
import { useJeton } from '../../session';
import { fs, rayon } from '../../theme';
import { useTheme } from '../../useTheme';
import { useMouvementReduit } from '../../composants/Animations';
import {
  CarteSoiree,
  cran,
  ECART_CARTES,
  EMPRISE_NOM,
  EMPRISE_PASTILLE,
  type Grappe,
  grouper,
  HAUTEUR_CARTE,
  latitudeDe,
  longitudeDe,
  ombreCarte,
  ORANGE_AFFLUENCE,
  REGION_DEFAUT,
  regionEnsemble,
  RepereGrappe,
  RepereSoiree,
  STYLE_JOUR,
  STYLE_NUIT,
} from '../../composants/ReperesCarte';

export default function CarteEvenements() {
  const reduit = useMouvementReduit();
  const { c, sombre, mode } = useTheme();
  const jeton = useJeton();
  const toast = useToast();
  const { top, bottom } = useSafeAreaInsets();
  const { width: largeurEcran, height: hauteurEcran } = useWindowDimensions();
  const carteRef = useRef<MapView>(null);
  const listeRef = useRef<FlatList<Evenement>>(null);

  const [evenements, setEvenements] = useState<Evenement[] | null>(null);
  // Le chargement a échoué : un panneau le dit, avec « Réessayer ». Avant,
  // l'échec vidait la carte en silence, comme s'il n'y avait aucune soirée
  // (constat MOB-07).
  const [erreur, setErreur] = useState<string | null>(null);
  const [nouvelEssai, setNouvelEssai] = useState(false);
  const [selectionId, setSelectionId] = useState<number | null>(null);
  const [autorisationPosition, setAutorisationPosition] = useState<'inconnue' | 'accordee' | 'refusee'>('inconnue');
  const [prete, setPrete] = useState(false);
  // L'échelle affichée, au demi-niveau de zoom près : c'est elle qui décide
  // des regroupements. La région exacte, elle, reste dans une référence —
  // déplacer la carte ne redessine donc rien.
  const [echelle, setEchelle] = useState({ lat: cran(REGION_DEFAUT.latitudeDelta), lon: cran(REGION_DEFAUT.longitudeDelta) });
  const regionRef = useRef<Region>(REGION_DEFAUT);
  const cadree = useRef(false);
  // Le carrousel ne pilote la carte que quand c'est le doigt qui le fait
  // défiler, pas quand il rejoint de lui-même la soirée d'un repère touché.
  const defileAuDoigt = useRef(false);
  const [glissement] = useState(() => new Animated.Value(0));

  const charger = useCallback(async () => {
    try {
      const r = await api.evenements(jeton, { type: 'all' });
      setEvenements(r.evenements);
      setErreur(null);
    } catch (e) {
      // Les soirées déjà affichées restent : seul le panneau d'erreur s'ajoute.
      setEvenements((avant) => avant ?? []);
      setErreur(e instanceof ErreurApi ? e.message : 'Impossible de charger les soirées.');
    } finally {
      setNouvelEssai(false);
    }
  }, [jeton]);

  useChargementAuRetour(charger);

  // Les soirées situables, d'ouest en est : c'est l'ordre du carrousel, pour
  // que glisser vers la droite déplace aussi la carte vers la droite. Deux
  // soirées au même endroit se suivent, la plus proche dans le temps d'abord.
  const localisables = useMemo(
    () => (evenements ?? [])
      .filter((e) => e.etablissement.latitude !== null && e.etablissement.longitude !== null)
      .sort((a, b) => longitudeDe(a) - longitudeDe(b) || latitudeDe(a) - latitudeDe(b) || a.date_heure.localeCompare(b.date_heure)),
    [evenements]
  );

  const indexSelection = selectionId === null ? -1 : localisables.findIndex((e) => e.id === selectionId);
  const ouvert = indexSelection >= 0;

  const grappes = useMemo(
    () => grouper(localisables, echelle.lat * EMPRISE_PASTILLE.lat, echelle.lon * EMPRISE_PASTILLE.lon),
    [localisables, echelle]
  );

  // Une bulle garde son nom tant qu'aucun autre repère ne tombe dessous.
  const nomsVisibles = useMemo(() => {
    const visibles = new Set<string>();
    for (const g of grappes) {
      const gene = grappes.some(
        (h) => h !== g
          && Math.abs(h.latitude - g.latitude) < echelle.lat * EMPRISE_NOM.lat
          && Math.abs(h.longitude - g.longitude) < echelle.lon * EMPRISE_NOM.lon
      );
      if (!gene) visibles.add(g.cle);
    }
    return visibles;
  }, [grappes, echelle]);

  // Premier cadrage sur l'ensemble des soirées, une seule fois : revenir sur
  // l'onglet recharge les soirées mais laisse la carte là où on l'avait mise.
  useEffect(() => {
    if (!prete || cadree.current || localisables.length === 0) return;
    cadree.current = true;
    carteRef.current?.animateToRegion(regionEnsemble(localisables), 400);
  }, [prete, localisables]);

  useEffect(() => {
    // « Réduire les animations » : le panneau se pose sans glisser.
    Animated.timing(glissement, { toValue: ouvert ? 1 : 0, duration: reduit ? 0 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [ouvert, glissement, reduit]);

  // Réserve la hauteur de la barre flottante (voir BarreOnglets.tsx) : le
  // carrousel s'arrête au-dessus de l'onglet actif, jamais derrière.
  const espaceBarre = reserveBarre(bottom);
  const largeurCarte = Math.min(largeurEcran - 60, 340);
  const pas = largeurCarte + ECART_CARTES;

  function auChangementRegion(region: Region) {
    regionRef.current = region;
    const suivante = { lat: cran(region.latitudeDelta), lon: cran(region.longitudeDelta) };
    setEchelle((e) => (e.lat === suivante.lat && e.lon === suivante.lon ? e : suivante));
  }

  /** Amène une soirée au milieu de ce qui reste visible au-dessus du carrousel. */
  function centrerSur(e: Evenement) {
    const masque = (HAUTEUR_CARTE + 16) / 2 / Math.max(1, hauteurEcran - espaceBarre);
    carteRef.current?.animateCamera(
      { center: { latitude: latitudeDe(e) - regionRef.current.latitudeDelta * masque, longitude: longitudeDe(e) } },
      { duration: 350 }
    );
  }

  function choisirRepere(e: Evenement) {
    const index = localisables.findIndex((x) => x.id === e.id);
    if (index < 0) return;
    defileAuDoigt.current = false;
    // Déjà ouvert, le carrousel glisse jusqu'à la carte ; fermé, il monte
    // directement à la bonne.
    listeRef.current?.scrollToOffset({ offset: index * pas, animated: ouvert });
    setSelectionId(e.id);
    centrerSur(e);
  }

  function ouvrirGrappe(grappe: Grappe) {
    // Plus de zoom par paliers : la grappe ouvre tout de suite le carrousel
    // sur sa première soirée, les autres la suivent d'un glissement. La
    // fiche est donc à un appui de plus, deux en tout.
    choisirRepere(grappe.evenements[0]);
  }

  function auDefilement(ev: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!defileAuDoigt.current) return;
    const index = Math.round(ev.nativeEvent.contentOffset.x / pas);
    const e = localisables[Math.max(0, Math.min(localisables.length - 1, index))];
    if (e && e.id !== selectionId) {
      setSelectionId(e.id);
      centrerSur(e);
    }
  }

  function toucherCarte(e: Evenement) {
    // Toute carte du carrousel ouvre sa fiche, même la voisine qui dépasse
    // sur le côté : un appui de moins.
    router.push({ pathname: '/evenement/[id]', params: { id: String(e.id) } });
  }

  async function meLocaliser() {
    // Localisation coupée dans le système, GPS sans signal : la promesse est
    // rejetée. Sans ce try, le bouton ne faisait rien, sans un mot.
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setAutorisationPosition('refusee');
        return;
      }
      setAutorisationPosition('accordee');
      const position = await Location.getCurrentPositionAsync({});
      carteRef.current?.animateToRegion({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      }, 500);
    } catch {
      toast('Position introuvable. Vérifie que la localisation est activée.', 'error');
    }
  }

  // Le point bleu « où je suis » peut s'afficher dès que la permission est
  // déjà là (accordée lors d'une visite précédente), sans attendre un tap.
  useEffect(() => {
    Location.getForegroundPermissionsAsync().then(({ status }) => {
      if (status === 'granted') setAutorisationPosition('accordee');
    }).catch(() => {});
  }, []);

  const teintes = [c.bleu, c.orange, ORANGE_AFFLUENCE, c.alerteVif];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <MapView
        ref={carteRef}
        provider={PROVIDER_DEFAULT}
        style={{ flex: 1 }}
        initialRegion={REGION_DEFAUT}
        userInterfaceStyle={sombre ? 'dark' : 'light'}
        customMapStyle={sombre ? STYLE_NUIT : STYLE_JOUR}
        showsPointsOfInterests={false}
        showsUserLocation={autorisationPosition === 'accordee'}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        // La carte reste à plat, nord en haut : c'est ce qui permet de savoir
        // quelles bulles se touchent sans interroger la carte à chaque image.
        rotateEnabled={false}
        pitchEnabled={false}
        // Le recentrage sur un repère touché est le nôtre (il tient compte
        // du carrousel), pas celui de Google.
        moveOnMarkerPress={false}
        mapPadding={{ top: 0, right: 0, bottom: espaceBarre, left: 0 }}
        onMapReady={() => setPrete(true)}
        onRegionChangeComplete={auChangementRegion}
        onPress={(ev) => { if (ev.nativeEvent.action !== 'marker-press') setSelectionId(null); }}
      >
        {grappes.map((g) => (g.evenements.length === 1 ? (
          <RepereSoiree
            key={g.cle}
            evenement={g.evenements[0]}
            actif={g.evenements[0].id === selectionId}
            nomVisible={nomsVisibles.has(g.cle)}
            onPress={choisirRepere}
          />
        ) : (
          <RepereGrappe key={g.cle} grappe={g} onPress={ouvrirGrappe} />
        )))}
      </MapView>

      <View pointerEvents="box-none" style={{ position: 'absolute', top: top + 12, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <BoutonRetour style={ombreCarte(mode)} />
        <View style={[{ flexShrink: 1, height: 42, justifyContent: 'center', backgroundColor: c.blanc, borderRadius: rayon.sm, paddingHorizontal: 14 }, ombreCarte(mode)]}>
          <T taille={fs[3]} poids={600} numberOfLines={1}>
            {evenements === null ? 'Chargement…' : erreur && localisables.length === 0 ? 'Carte indisponible' : `${localisables.length} soirée${localisables.length > 1 ? 's' : ''} sur la carte`}
          </T>
        </View>
        <BoutonIcone
          icone={autorisationPosition === 'refusee' ? 'interdit' : 'epingle'}
          libelle="Me localiser"
          onPress={meLocaliser}
          style={ombreCarte(mode)}
        />
      </View>

      {/* Seconde rangée, fixe : la légende des couleurs. Plus rien ne saute
          quand le carrousel monte. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: top + 64, left: 16, right: 16, flexDirection: 'row', alignItems: 'center' }}>
        <View
          accessible
          accessibilityLabel={`Couleur des repères selon le nombre d'inscrits : ${libellesAffluence().join(', ')}`}
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.blanc, borderRadius: rayon.sm, paddingVertical: 7, paddingHorizontal: 12 }, ombreCarte(mode)]}
        >
          <Icone nom="personnes" taille={14} couleur={c.grisFonce} />
          {libellesAffluence().map((libelle, i) => (
            <View key={libelle} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: teintes[i] }} />
              <T taille={fs[1]} poids={500} couleur={c.grisFonce}>{libelle}</T>
            </View>
          ))}
        </View>
      </View>

      <Animated.View
        pointerEvents={ouvert ? 'box-none' : 'none'}
        accessibilityElementsHidden={!ouvert}
        importantForAccessibility={ouvert ? 'auto' : 'no-hide-descendants'}
        style={{
          position: 'absolute', left: 0, right: 0, bottom: espaceBarre + 16,
          opacity: glissement,
          transform: [{ translateY: glissement.interpolate({ inputRange: [0, 1], outputRange: [HAUTEUR_CARTE + 40, 0] }) }],
        }}
      >
        <FlatList
          ref={listeRef}
          data={localisables}
          keyExtractor={(e) => String(e.id)}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={pas}
          decelerationRate="fast"
          // Android accroche sinon plusieurs cartes d'un seul geste.
          disableIntervalMomentum={Platform.OS === 'android'}
          contentContainerStyle={{ paddingHorizontal: (largeurEcran - largeurCarte) / 2, gap: ECART_CARTES }}
          getItemLayout={(_, index) => ({ length: pas, offset: pas * index, index })}
          scrollEventThrottle={16}
          onTouchStart={() => { defileAuDoigt.current = true; }}
          onScrollBeginDrag={() => { defileAuDoigt.current = true; }}
          onScroll={auDefilement}
          renderItem={({ item }) => (
            <CarteSoiree evenement={item} actif={item.id === selectionId} largeur={largeurCarte} onPress={toucherCarte} />
          )}
        />
      </Animated.View>

      {erreur && !ouvert ? (
        <View
          accessibilityRole="alert"
          style={[{
            position: 'absolute', left: 16, right: 16, bottom: espaceBarre + 16,
            backgroundColor: c.blanc, borderRadius: rayon.carte, padding: 16, gap: 12, alignItems: 'center',
          }, ombreCarte(mode)]}
        >
          <T taille={fs[4]} couleur={c.grisFonce} style={{ textAlign: 'center' }}>{erreur}</T>
          <Bouton
            libelle="Réessayer"
            variante="contour"
            chargement={nouvelEssai}
            onPress={() => { setNouvelEssai(true); void charger(); }}
            style={{ alignSelf: 'center' }}
          />
        </View>
      ) : null}
    </View>
  );
}
