/**
 * Ce que la carte des soirées dessine : géométrie et regroupement des repères,
 * fonds de carte jour et nuit, bulles d'affluence, grappes et cartes du
 * carrousel. L'écran (app/(tabs)/carte.tsx) garde l'état, la localisation et
 * les gestes ; voir son en-tête pour le comportement d'ensemble.
 */

import React, { memo, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Marker, type MapStyleElement, type Region } from 'react-native-maps';

import { type Evenement } from '../api';
import { PastilleEnCours } from './CarteEvenement';
import { AvatarsEmpiles, Pastille } from './Design';
import { Icone } from './Icone';
import { T } from './Texte';
import { LIBELLES_TYPE } from '../catalogue';
import { dateFr } from '../format';
import { libelleInscrits, palierAffluence } from '../regles';
import { type Couleurs, encreSur, fixe, fs, type Mode, rayon, sans, taille } from '../theme';
import { useTheme } from '../useTheme';
import { useMouvementReduit } from './Animations';

// Clermont-Ferrand, cœur de la charte : la carte s'ouvre là par défaut, avant
// même d'avoir chargé la moindre soirée ou localisé qui que ce soit.
export const REGION_DEFAUT: Region = { latitude: 45.7772, longitude: 3.087, latitudeDelta: 0.08, longitudeDelta: 0.08 };

// Géométrie du repère. La hauteur est fixe, sélectionné ou non : l'ancrage
// sur la pointe ne bouge donc jamais.
const HAUTEUR_BULLE = 32;
const POINTE = 7;
/** Sous la pointe, la place du halo « en cours ». */
const SOCLE = 7;
const HAUTEUR_REPERE = HAUTEUR_BULLE + POINTE + SOCLE;
/** Android ancre en proportion de l'image, Apple Plans en points depuis le centre. */
const ANCRE_REPERE = { x: 0.5, y: (HAUTEUR_BULLE + POINTE) / HAUTEUR_REPERE };
const DECALAGE_REPERE = { x: 0, y: -(HAUTEUR_BULLE + POINTE - HAUTEUR_REPERE / 2) };
const ANCRE_CENTRE = { x: 0.5, y: 0.5 };

// Géométrie du carrousel.
export const HAUTEUR_CARTE = 124;
export const ECART_CARTES = 10;

// Emprise d'un repère, en part de la région affichée (largeur × hauteur
// d'écran). Deux pastilles plus proches que cela se regroupent ; deux bulles
// plus proches que cela perdent leur nom.
export const EMPRISE_PASTILLE = { lat: 0.05, lon: 0.09 };
export const EMPRISE_NOM = { lat: 0.06, lon: 0.38 };

/**
 * Le fond de carte de Google (Android) : sans commerces ni arrêts, pour que
 * les soirées soient seules à parler. La nuit, il reprend le fond sombre de
 * la refonte (#0E0E12, surfaces #1C1C22). Apple Plans suit le thème par userInterfaceStyle.
 */
export const STYLE_JOUR: MapStyleElement[] = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];
export const STYLE_NUIT: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#15151A' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8C8C99' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0E0E12' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#1A1A22' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24242C' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#33333D' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#101B38' }] },
];

/**
 * L'ombre de ce qui flotte sur la carte (repères, boutons, carrousel) :
 * légère, mais présente, pour détacher l'élément du fond de carte. Les
 * ombres du thème sont réservées à la barre d'onglets.
 */
export function ombreCarte(mode: Mode) {
  return mode === 'sombre'
    ? { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 8, elevation: 5 }
    : { shadowColor: fixe.basalte, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 8, elevation: 5 };
}

/** Les paliers d'affluence : dôme, moutarde, orange, puis rose vif (sans vert). */
export const ORANGE_AFFLUENCE = '#FF8A3D';
function teinteAffluence(c: Couleurs, inscrits: number): string {
  return [c.bleu, c.orange, ORANGE_AFFLUENCE, c.alerteVif][palierAffluence(inscrits)];
}

/** Ce qu'un lecteur d'écran annonce sur un repère ou une carte. */
function etiquetteEvenement(e: Evenement): string {
  const quand = e.en_cours ? 'en cours' : dateFr(e.date_heure, 'l j M à H\\hi');
  return `${e.titre}, ${e.etablissement.nom}, ${quand}, ${libelleInscrits(e.places.inscrits)}`;
}

export const latitudeDe = (e: Evenement) => e.etablissement.latitude as number;
export const longitudeDe = (e: Evenement) => e.etablissement.longitude as number;

export type Grappe = { cle: string; latitude: number; longitude: number; evenements: Evenement[] };

/**
 * Regroupe les soirées trop proches pour rester tapables séparément. Le
 * seuil vient de l'échelle affichée : resserré en vue rapprochée, large en
 * vue d'ensemble — pas une distance fixe en mètres, qui sur-regrouperait dès
 * qu'on dézoome un peu.
 *
 * La clé d'une grappe est faite des soirées qu'elle contient, pas de sa
 * position : tant que ses membres ne changent pas, son repère reste le même
 * à l'écran au lieu d'être détruit et recréé à chaque zoom.
 */
export function grouper(evenements: Evenement[], seuilLat: number, seuilLon: number): Grappe[] {
  const grappes: Omit<Grappe, 'cle'>[] = [];
  for (const e of evenements) {
    const latitude = latitudeDe(e);
    const longitude = longitudeDe(e);
    const existante = grappes.find(
      (g) => Math.abs(g.latitude - latitude) < seuilLat && Math.abs(g.longitude - longitude) < seuilLon
    );
    if (existante) {
      existante.evenements.push(e);
      // Recentre sur la moyenne du groupe, pas sur le premier arrivé.
      const n = existante.evenements.length;
      existante.latitude += (latitude - existante.latitude) / n;
      existante.longitude += (longitude - existante.longitude) / n;
    } else {
      grappes.push({ latitude, longitude, evenements: [e] });
    }
  }
  return grappes.map((g) => ({ ...g, cle: g.evenements.map((e) => e.id).join('-') }));
}

/** La région qui contient toutes les soirées, avec de l'air autour. */
export function regionEnsemble(evenements: Evenement[]): Region {
  const lats = evenements.map(latitudeDe);
  const lons = evenements.map(longitudeDe);
  const [latMin, latMax] = [Math.min(...lats), Math.max(...lats)];
  const [lonMin, lonMax] = [Math.min(...lons), Math.max(...lons)];
  return {
    latitude: (latMin + latMax) / 2,
    longitude: (lonMin + lonMax) / 2,
    latitudeDelta: Math.max(0.05, (latMax - latMin) * 1.8),
    longitudeDelta: Math.max(0.05, (lonMax - lonMin) * 1.8),
  };
}

/** L'échelle au demi-niveau de zoom près : en dessous, rien ne se regroupe autrement. */
export const cran = (delta: number) => 2 ** (Math.round(Math.log2(delta) * 2) / 2);

/**
 * Sur Android, un repère personnalisé est une image figée : la carte ne le
 * redessine que si on le lui demande, et le lui demander en permanence coûte
 * cher. On le demande donc un court instant après chaque changement
 * d'apparence, puis on relâche.
 */
function useRedessin(signature: string): boolean {
  const [dessinee, setDessinee] = useState<string | null>(null);
  useEffect(() => {
    const minuterie = setTimeout(() => setDessinee(signature), 400);
    return () => clearTimeout(minuterie);
  }, [signature]);
  return dessinee !== signature;
}

/** La bulle d'une soirée : pastille du nombre d'inscrits, nom, pointe. */
const Bulle = memo(function Bulle({ inscrits, titre, enCours, actif, nomVisible, reduit }: {
  inscrits: number; titre: string; enCours: boolean; actif: boolean; nomVisible: boolean; reduit: boolean;
}) {
  const { c, mode } = useTheme();
  const [pouls] = useState(() => new Animated.Value(0));

  // « Réduire les animations » : le halo reste, immobile.
  useEffect(() => {
    if (!enCours || reduit) return;
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(pouls, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pouls, { toValue: 0, duration: 800, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    );
    boucle.start();
    return () => boucle.stop();
  }, [enCours, reduit, pouls]);

  const teinte = teinteAffluence(c, inscrits);
  const fond = actif ? teinte : c.blanc;
  const bordure = actif ? teinte : c.line2;
  const encre = actif ? encreSur(teinte) : c.noir;

  return (
    <View style={{ height: HAUTEUR_REPERE, alignItems: 'center' }}>
      {enCours ? (
        <Animated.View
          style={{
            // Un anneau posé au sol, centré sur la pointe : une onde, pas un
            // aplat — il ne doit jamais masquer la pointe qu'il entoure.
            position: 'absolute', bottom: 1, width: 26, height: 12, borderRadius: 6, borderWidth: 2, borderColor: teinte,
            opacity: pouls.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.15] }),
            transform: [{ scale: pouls.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.15] }) }],
          }}
        />
      ) : null}
      <View
        style={[
          {
            height: HAUTEUR_BULLE, borderRadius: HAUTEUR_BULLE / 2, flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingLeft: 3, paddingRight: nomVisible ? 10 : 3, backgroundColor: fond, borderWidth: 1, borderColor: bordure,
          },
          ombreCarte(mode),
        ]}
      >
        <View style={{ minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? encre : teinte }}>
          <Text style={{ fontFamily: sans(700), fontSize: fs[2], color: actif ? teinte : encreSur(teinte), fontVariant: ['tabular-nums'] }}>{inscrits}</Text>
        </View>
        {nomVisible ? (
          <Text numberOfLines={1} style={{ fontFamily: sans(600), fontSize: fs[2], color: encre, maxWidth: 132 }}>{titre}</Text>
        ) : null}
      </View>
      {/* La pointe recouvre d'un point le filet du bas de la bulle : les deux
          ne font qu'une seule forme, sans couture. */}
      <Svg width={14} height={POINTE + 1} viewBox={`0 0 14 ${POINTE + 1}`} style={{ marginTop: -1 }}>
        <Path d={`M0 0L7 ${POINTE}L14 0Z`} fill={fond} />
        <Path d={`M0 0L7 ${POINTE}L14 0`} fill="none" stroke={bordure} strokeWidth={1} />
      </Svg>
    </View>
  );
});

/** Le repère d'une soirée isolée. */
export function RepereSoiree({ evenement, actif, nomVisible, onPress }: {
  evenement: Evenement; actif: boolean; nomVisible: boolean; onPress: (e: Evenement) => void;
}) {
  const { mode } = useTheme();
  // Android (Google Maps) dessine chaque repère en image : un halo animé
  // l'obligeait à redessiner cette image en continu, soit du processeur et
  // de la batterie pour un simple effet. Le halo y reste donc immobile,
  // comme en mouvement réduit. Apple Maps (iOS) affiche la vue telle quelle.
  const reduit = useMouvementReduit() || Platform.OS === 'android';
  const inscrits = evenement.places.inscrits;
  const redessin = useRedessin(`${mode}|${actif}|${nomVisible}|${inscrits}|${evenement.titre}|${reduit}`);
  return (
    <Marker
      coordinate={{ latitude: latitudeDe(evenement), longitude: longitudeDe(evenement) }}
      anchor={ANCRE_REPERE}
      centerOffset={DECALAGE_REPERE}
      zIndex={actif ? 10 : palierAffluence(inscrits)}
      onPress={() => onPress(evenement)}
      stopPropagation
      // Le halo d'une soirée en cours bouge sans arrêt (iOS) : elle seule
      // reste suivie. Immobile sur Android et en mouvement réduit : plus de
      // redessin continu.
      tracksViewChanges={redessin || (evenement.en_cours && !reduit)}
      accessibilityLabel={etiquetteEvenement(evenement)}
    >
      <Bulle inscrits={inscrits} titre={evenement.titre} enCours={evenement.en_cours} actif={actif} nomVisible={actif || nomVisible} reduit={reduit} />
    </Marker>
  );
}

/**
 * Le repère d'un regroupement : « 3 soirées », jamais un nombre seul, qu'on
 * prendrait pour un nombre d'inscrits. Sa pastille a la couleur de la soirée
 * la plus fréquentée du lot.
 */
export function RepereGrappe({ grappe, onPress }: { grappe: Grappe; onPress: (g: Grappe) => void }) {
  const { c, mode } = useTheme();
  const n = grappe.evenements.length;
  const teinte = teinteAffluence(c, Math.max(...grappe.evenements.map((e) => e.places.inscrits)));
  const redessin = useRedessin(`${mode}|${n}|${teinte}`);
  return (
    <Marker
      coordinate={{ latitude: grappe.latitude, longitude: grappe.longitude }}
      anchor={ANCRE_CENTRE}
      zIndex={5}
      onPress={() => onPress(grappe)}
      stopPropagation
      tracksViewChanges={redessin}
      accessibilityLabel={`${n} soirées à cet endroit, dont ${grappe.evenements[0].etablissement.nom}`}
    >
      <View
        style={[
          {
            height: HAUTEUR_BULLE, borderRadius: HAUTEUR_BULLE / 2, flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingLeft: 9, paddingRight: 11, backgroundColor: c.blanc, borderWidth: 1, borderColor: c.line2,
          },
          ombreCarte(mode),
        ]}
      >
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: teinte }} />
        <Text style={{ fontFamily: sans(700), fontSize: fs[2], color: c.noir }}>{n} soirées</Text>
      </View>
    </Marker>
  );
}

/**
 * Une carte du carrousel : le résumé d'une soirée, d'un coup d'œil. Mêmes
 * pastilles et même titre que les cartes d'Explorer, en plus court.
 */
export const CarteSoiree = memo(function CarteSoiree({ evenement, actif, largeur, onPress }: {
  evenement: Evenement; actif: boolean; largeur: number; onPress: (e: Evenement) => void;
}) {
  const { c, mode } = useTheme();
  const teinte = teinteAffluence(c, evenement.places.inscrits);
  const reduction = evenement.reduction ?? 0;
  const remise = reduction > 0 ? `-${reduction}%` : evenement.is_gratuit ? 'Gratuit' : null;
  const amis = evenement.amis.nb > 0 ? evenement.amis : null;
  const type = LIBELLES_TYPE[evenement.etablissement.type];

  return (
    <Pressable
      onPress={() => onPress(evenement)}
      accessibilityRole="button"
      accessibilityLabel={etiquetteEvenement(evenement)}
      accessibilityHint="Ouvre la fiche de la soirée"
      style={[
        {
          width: largeur, height: HAUTEUR_CARTE, backgroundColor: c.blanc, borderRadius: rayon.personne, padding: 14,
          justifyContent: 'space-between', borderWidth: 1.5, borderColor: actif ? teinte : 'transparent',
        },
        ombreCarte(mode),
      ]}
    >
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          {evenement.en_cours
            ? <PastilleEnCours />
            : <Pastille libelle={dateFr(evenement.date_heure, 'D j M à H\\hi')} fond={c.surface2} encre={c.noir} />}
          {remise ? <Pastille libelle={remise} fond={c.surface2} encre={c.noir} /> : null}
        </View>
        <Text numberOfLines={1} style={{ fontFamily: sans(700), fontSize: taille.titreCarteSport - 2, letterSpacing: -0.03 * (taille.titreCarteSport - 2), color: c.noir }}>
          {evenement.titre}
        </Text>
        <T taille={fs[3]} couleur={c.gris} numberOfLines={1} style={{ marginTop: 1 }}>
          {evenement.etablissement.nom}{type ? `, ${type}` : ''}
        </T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T taille={fs[3]} poids={600}>{libelleInscrits(evenement.places.inscrits)}</T>
        {evenement.places.complet ? <T taille={fs[3]} poids={600} couleur={c.danger}>Complet</T> : null}
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
          {amis ? (
            <AvatarsEmpiles
              personnes={amis.prenoms.slice(0, 3).map((p, i) => ({ cle: `${p}${i}`, prenom: p }))}
              fond={c.blanc}
              taille={20}
            />
          ) : null}
          <Icone nom="fleche-d" taille={16} couleur={c.gris} />
        </View>
      </View>
    </Pressable>
  );
});
