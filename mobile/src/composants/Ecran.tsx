/**
 * La coquille d'un écran : .app-shell, .page-header et .page-content.
 *
 * Fond de page, marge haute sous la barre d'état, gouttière de 18 px (gutter), et la
 * réserve basse qui empêche la barre d'onglets flottante de recouvrir la fin
 * du contenu (--nav-h + 16 px). Le tirer-pour-rafraîchir remplace le
 * rechargement de page du site.
 *
 * Chargement et erreur : le site rend ses pages côté serveur et n'a jamais
 * d'écran d'attente ; une application, si. Ils restent sobres — le rond lave,
 * ou la phrase d'erreur et « Réessayer ».
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Platform, RefreshControl, ScrollView, View, type ListRenderItemInfo, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dateFr } from '../format';
import { useHorsLigne, useRechargementAuRetour } from '../horsLigne';
import { fs, gutter, rayon } from '../theme';
import { useTheme } from '../useTheme';
import { reserveBarre } from './BarreOnglets';
import { Bouton } from './Bouton';
import { Icone } from './Icone';
import { T } from './Texte';

/**
 * « Hors connexion · données de 14h05 » : posé en haut de chaque écran tant
 * que l'API relit ses copies (horsLigne.ts). Les pass et leur QR code restent
 * présentables ; ce qui a pu changer depuis (places, annulations) le sera au
 * retour du réseau.
 */
export function BandeauHorsLigne({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const depuis = useHorsLigne();
  if (depuis === null) return null;
  const d = new Date(depuis);
  // Aujourd'hui à Paris, comme l'heure affichée (format.ts).
  const jour = dateFr(d, 'Y-m-d') === dateFr(new Date(), 'Y-m-d') ?dateFr(d, 'H\\hi') : dateFr(d, 'j M à H\\hi');
  return (
    <View
      accessibilityRole="alert"
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: gutter, marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: rayon.sm, backgroundColor: c.surface2 }, style]}
    >
      <Icone nom="info" taille={16} couleur={c.grisFonce} />
      <T taille={fs[3]} couleur={c.grisFonce} style={{ flex: 1 }}>
        Hors connexion, données de {jour}
      </T>
    </View>
  );
}

type Props = {
  children: React.ReactNode;
  /** La barre d'onglets est-elle affichée sous cet écran ? */
  avecBarre?: boolean;
  rafraichit?: boolean;
  onRafraichir?: () => void;
  /**
   * Pour un écran sans « tirer pour rafraîchir » qui peut afficher une copie
   * hors connexion : rechargé au retour au premier plan (voir horsLigne.ts).
   */
  rechargerAuRetour?: () => void;
  /** Contenu hors défilement (feuilles modales). */
  horsDefilement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Pas de marge haute : l'écran pose lui-même son en-tête (fiche événement). */
  plein?: boolean;
  /** Pour faire défiler l'écran jusqu'à un bloc (« Modifier » → le formulaire). */
  defilementRef?: React.RefObject<ScrollView | null>;
};

/**
 * Android, bord à bord (SDK 57) : la fenêtre ne se redimensionne plus sous le
 * clavier et `automaticallyAdjustKeyboardInsets` n'existe que sur iOS. La
 * hauteur du clavier est donc ajoutée en bas du contenu, pour que le dernier
 * champ puisse remonter au-dessus.
 */
function useClavierAndroid(): number {
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const montre = Keyboard.addListener('keyboardDidShow', (e) => setHauteur(e.endCoordinates.height));
    const cache = Keyboard.addListener('keyboardDidHide', () => setHauteur(0));
    return () => { montre.remove(); cache.remove(); };
  }, []);
  return hauteur;
}

export function Ecran({ children, avecBarre = true, rafraichit = false, onRafraichir, rechargerAuRetour, horsDefilement, style, plein, defilementRef }: Props) {
  const { c } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const clavier = useClavierAndroid();
  // Données hors connexion à l'écran : nouvel essai au retour au premier plan.
  useRechargementAuRetour(onRafraichir ?? rechargerAuRetour);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        ref={defilementRef}
        keyboardShouldPersistTaps="handled"
        // Faire défiler ferme le clavier (retour du 4 décembre 2026).
        keyboardDismissMode="on-drag"
        // iOS : le contenu se décale sous le clavier, le champ du bas reste
        // visible pendant la saisie (compte, suppression, formulaires pro).
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          { paddingTop: plein ? 0 : top, paddingBottom: Math.max(avecBarre ? reserveBarre(bottom) : 24 + bottom, clavier + 24), width: '100%', maxWidth: 440, alignSelf: 'center' },
          style,
        ]}
        refreshControl={onRafraichir ? (
          // progressViewOffset descend le rond de chargement de la hauteur de
          // la zone sûre : sans lui, il se dessinait au ras du haut du
          // ScrollView, sous l'encoche ou la Dynamic Island plutôt qu'en
          // dessous.
          <RefreshControl refreshing={rafraichit} onRefresh={onRafraichir} tintColor={c.rouge} colors={[c.rouge]} progressBackgroundColor={c.blanc} progressViewOffset={top} />
        ) : undefined}
      >
        <BandeauHorsLigne style={plein ? { marginTop: top + 8 } : undefined} />
        {children}
      </ScrollView>
      {horsDefilement}
    </View>
  );
}

type PropsListe<T> = Omit<Props, 'children' | 'defilementRef'> & {
  /** Les éléments de la liste. Seuls ceux proches de l'écran sont rendus. */
  donnees: readonly T[];
  rendu: (element: T, index: number) => React.ReactElement | null;
  cle: (element: T) => string;
  /** Ce qui précède la liste (en-tête, filtres) : défile avec elle. */
  entete?: React.ReactElement | null;
  /** Ce qui la suit (« Voir plus », chargement de la suite). */
  pied?: React.ReactElement | null;
  /** Affiché à la place de la liste quand elle est vide. */
  vide?: React.ReactElement | null;
  /** Appelé à l'approche de la fin : charge la page suivante. */
  finAtteinte?: () => void;
  /** Pose la gouttière (comme Contenu) autour de chaque élément. */
  gouttiere?: boolean;
};

/**
 * Ecran pour une longue liste : la même coquille qu'Ecran (fond, marges,
 * réserve sous la barre d'onglets, tirer pour rafraîchir, bandeau hors
 * connexion), mais une FlatList au lieu d'un ScrollView.
 *
 * Un ScrollView rend tous ses enfants d'un coup : avec 200 cartes à photo,
 * la mémoire grimpe et le défilement saccade sur un téléphone moyen. Ici,
 * seuls les éléments proches de l'écran existent ; les autres sont rendus à
 * l'approche et libérés en s'éloignant.
 */
export function EcranListe<T>({
  donnees, rendu, cle, entete, pied, vide, finAtteinte, gouttiere,
  avecBarre = true, rafraichit = false, onRafraichir, rechargerAuRetour, horsDefilement, style, plein,
}: PropsListe<T>) {
  const { c } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const clavier = useClavierAndroid();
  useRechargementAuRetour(onRafraichir ?? rechargerAuRetour);
  const rendre = useCallback(({ item, index }: ListRenderItemInfo<T>) => {
    const el = rendu(item, index);
    return gouttiere ? <View style={{ paddingHorizontal: gutter }}>{el}</View> : el;
  }, [rendu, gouttiere]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={donnees}
        renderItem={rendre}
        keyExtractor={cle}
        keyboardShouldPersistTaps="handled"
        // Faire défiler ferme le clavier (retour du 4 décembre 2026).
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          { paddingTop: plein ? 0 : top, paddingBottom: Math.max(avecBarre ? reserveBarre(bottom) : 24 + bottom, clavier + 24), width: '100%', maxWidth: 440, alignSelf: 'center' },
          style,
        ]}
        ListHeaderComponent={
          <>
            <BandeauHorsLigne style={plein ? { marginTop: top + 8 } : undefined} />
            {entete}
          </>
        }
        ListFooterComponent={pied ?? null}
        ListEmptyComponent={vide ?? null}
        onEndReached={finAtteinte}
        onEndReachedThreshold={0.6}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={9}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={onRafraichir ? (
          <RefreshControl refreshing={rafraichit} onRefresh={onRafraichir} tintColor={c.rouge} colors={[c.rouge]} progressBackgroundColor={c.blanc} progressViewOffset={top} />
        ) : undefined}
      />
      {horsDefilement}
    </View>
  );
}

/** .page-header : 24 px en haut, 12 px en bas, la gouttière sur les côtés. */
export function EnTete({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ paddingTop: 24, paddingHorizontal: gutter, paddingBottom: 12 }, style]}>{children}</View>;
}

/** .page-content : la gouttière, 24 px en bas. */
export function Contenu({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ paddingHorizontal: gutter, paddingBottom: 24 }, style]}>{children}</View>;
}

export function Chargement() {
  const { c } = useTheme();
  return (
    <View style={{ paddingVertical: 60, alignItems: 'center' }}>
      <ActivityIndicator color={c.rouge} />
    </View>
  );
}

export function Erreur({ message, onReessayer }: { message: string; onReessayer: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingVertical: 48, paddingHorizontal: gutter, alignItems: 'center', gap: 16 }}>
      <T taille={fs[5]} couleur={c.grisFonce} style={{ textAlign: 'center' }}>{message}</T>
      {/* Bouton se cale à gauche par défaut (alignSelf) : on le recentre ici. */}
      <Bouton libelle="Réessayer" variante="contour" onPress={onReessayer} style={{ alignSelf: 'center' }} />
    </View>
  );
}
