/**
 * Les petits composants de la charte, chacun calqué sur sa classe CSS :
 * .pill, .badge, avatarHtml(), .hub-toggle, .progress-bar, .section-divider,
 * .bouton-retour, .card, .encart-ok / .encart-info / .form-error.
 */

import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';

import { Photo } from './Photo';
import { encreSur, fixe, fs, lsEm, mono, police, rayon, sans, toucheMin } from '../theme';
import { useTheme } from '../useTheme';
import { PressableAnime } from './Animations';
import { Icone, type NomIcone } from './Icone';
import { T } from './Texte';

// ─── Chip de filtre ─────────────────────────────────────────────────────────

/**
 * La chip de filtre de la refonte : fond surface sans bordure au repos,
 * encre (texte inversé) une fois choisie, rayon 12, 40 px de haut au moins.
 *
 *  - `carre` : le petit carré coloré (28 px, rayon 10) qui porte l'icône de
 *    la catégorie en blanc ;
 *  - `contour` : la chip « Filtres », bordée d'encre.
 *
 * `accent`, `musique` et `couleurTexte` sont acceptés pour les écrans pas
 * encore redessinés (partenaire, admin), sans effet sur le dessin.
 */
export function Pilule({ libelle, actif, onPress, icone, contour, style, accessibilityLabel }: {
  libelle: string;
  actif: boolean;
  onPress: () => void;
  icone?: NomIcone;
  /** Ancien carré de couleur de catégorie : retiré le 2026-12-04, ignoré. */
  carre?: string;
  contour?: boolean;
  accent?: string;
  musique?: boolean;
  style?: StyleProp<ViewStyle>;
  couleurTexte?: string;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const encre = actif ? c.surEncre : c.noir;
  return (
    <PressableAnime
      onPress={onPress}
      // 40 px de haut : la marge tactile complète les 44 pt.
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? libelle}
      accessibilityState={{ selected: actif }}
      style={[
        {
          flexDirection: 'row', alignItems: 'center', gap: 8,
          minHeight: 40, paddingVertical: 9, paddingLeft: 14, paddingRight: 14,
          borderRadius: rayon.sm, borderWidth: 1.5,
          borderColor: contour ? c.noir : actif ? c.noir : c.blanc,
          backgroundColor: actif ? c.noir : contour ? 'transparent' : c.blanc,
        },
        style,
      ]}
    >
      {icone ? (
        <Icone nom={icone} taille={17} couleur={encre} trait={2} />
      ) : null}
      <Text style={{ fontFamily: sans(500), fontSize: fs[4], color: encre }}>{libelle}</Text>
    </PressableAnime>
  );
}

// ─── .badge ─────────────────────────────────────────────────────────────────

export function Badge({ libelle, fond, encre, filet, icone, espacement = lsEm.label, style }: {
  libelle: string;
  fond: string;
  encre: string;
  filet?: string;
  icone?: NomIcone;
  espacement?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 10, borderRadius: rayon.pill, backgroundColor: fond },
        filet ? { borderWidth: 1, borderColor: filet } : null,
        style,
      ]}
    >
      {icone ? <Icone nom={icone} taille={16} couleur={encre} /> : null}
      <Text style={{ fontFamily: mono(500), fontSize: fs[1], letterSpacing: espacement * fs[1], textTransform: 'uppercase', color: encre }}>
        {libelle}
      </Text>
    </View>
  );
}

// ─── avatarHtml() ───────────────────────────────────────────────────────────

/**
 * La photo, ou l'initiale sur un rond de couleur — le repli d'avatarHtml() :
 * Onest 700 (police.display), encre choisie selon le fond (encreSur()), corps
 * de 40 % du diamètre (11 px au minimum).
 */
export function Avatar({ photo, prenom, taille = 48, fond, anneau }: {
  photo?: string | null;
  prenom: string;
  taille?: number;
  fond?: string;
  /** box-shadow d'anneau (.avatar dans une pile, podium). */
  anneau?: { couleur: string; epaisseur: number };
}) {
  const { c } = useTheme();
  const cadre = {
    width: taille, height: taille, borderRadius: taille / 2,
    ...(anneau ? { borderWidth: anneau.epaisseur, borderColor: anneau.couleur } : null),
  };
  if (photo) {
    return <Photo uri={photo} accessibilityLabel={`Photo de ${prenom}`} style={cadre} />;
  }
  const corps = Math.max(11, Math.round(taille * 0.4));
  return (
    <View accessible={false} style={[cadre, { backgroundColor: fond ?? c.bleu, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ fontFamily: police.display, fontSize: corps, lineHeight: corps * 1.2, color: encreSur(fond ?? c.bleu) }}>
        {(prenom || '?').charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

// ─── .hub-toggle ────────────────────────────────────────────────────────────

export function Segments<K extends string>({ options, valeur, onChange, style }: {
  options: { code: K; libelle: string }[];
  valeur: K;
  onChange: (code: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', backgroundColor: c.blanc, padding: 5, borderRadius: rayon.pill }, style]}>
      {options.map((o) => {
        const actif = o.code === valeur;
        return (
          <PressableAnime
            key={o.code}
            onPress={() => onChange(o.code)}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            style={{ flex: 1, minHeight: toucheMin, paddingVertical: 12, paddingHorizontal: 6, borderRadius: rayon.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? c.noir : 'transparent' }}
          >
            <Text numberOfLines={1} style={{ fontFamily: sans(600), fontSize: fs[4], color: actif ? c.surEncre : c.grisFonce }}>{o.libelle}</Text>
          </PressableAnime>
        );
      })}
    </View>
  );
}

// ─── .progress-bar ──────────────────────────────────────────────────────────

export function Jauge({ pourcentage, piste, remplissage, hauteur = 6, style }: {
  pourcentage: number;
  piste: string;
  remplissage: string;
  hauteur?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const p = Math.max(0, Math.min(100, pourcentage));
  return (
    <View style={[{ height: hauteur, backgroundColor: piste, borderRadius: rayon.pill, overflow: 'hidden' }, style]}>
      <View style={{ width: `${p}%`, height: '100%', backgroundColor: remplissage, borderRadius: rayon.pill }} />
    </View>
  );
}

// ─── .section-divider ───────────────────────────────────────────────────────

export function Separateur({ libelle, style }: { libelle?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, marginBottom: 14 }, style]}>
      <View style={{ flex: 1, height: 1, backgroundColor: c.line2 }} />
      {libelle ? (
        <Text accessibilityRole="header" style={{ fontFamily: mono(500), fontSize: fs[1], letterSpacing: lsEm.label * fs[1], textTransform: 'uppercase', color: c.gris }}>
          {libelle}
        </Text>
      ) : null}
      {libelle ? <View style={{ flex: 1, height: 1, backgroundColor: c.line2 }} /> : null}
    </View>
  );
}

// ─── .bouton-retour ─────────────────────────────────────────────────────────

export function BoutonRetour({ media, vers, style, libelle = 'Retour' }: {
  media?: boolean;
  /**
   * Route explicite ; sinon retour dans l'historique. Toujours avec son
   * groupe (« /(tabs)/moi ») : moi, index, evenements et culture existent
   * dans plusieurs espaces, et « /moi » tout court visait celui du pro,
   * fermé à l'étudiant — le bouton ne faisait rien (essai du 2026-12-08).
   */
  vers?: string;
  style?: StyleProp<ViewStyle>;
  libelle?: string;
}) {
  const { c } = useTheme();
  return (
    <PressableAnime
      onPress={() => (vers ? router.navigate(vers as never) : router.canGoBack() ? router.back() : router.navigate('/'))}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      // 42 px visibles, 44 au toucher : le minimum d'Apple (constat MOB-09).
      hitSlop={1}
      style={[
        // Refonte 2026-11 : carré arrondi de 42 px, comme les boutons d'en-tête.
        { width: 42, height: 42, borderRadius: rayon.sm, alignItems: 'center', justifyContent: 'center' },
        media ? { backgroundColor: fixe.basalte } : { backgroundColor: c.blanc },
        style,
      ]}
    >
      <Icone nom="chevron-g" taille={20} couleur={media ? fixe.craie : c.noir} />
    </PressableAnime>
  );
}

// ─── Lien texte suivi d'un chevron ──────────────────────────────────────────

/**
 * Un lien en toutes lettres (« Tout voir », « Trouve des étudiants à
 * suivre ») suivi du chevron du jeu d'icônes. Il remplace la flèche tapée
 * dans le texte : aucun pictogramme Unicode dans l'interface, seulement des
 * icônes (constat MOB-10). 44 px de haut au toucher, comme les boutons.
 */
export function LienFleche({ libelle, onPress, couleur, taille = fs[3], centre, style }: {
  libelle: string;
  onPress: () => void;
  /** Par défaut, le bleu des liens du hub (surRougeClair). */
  couleur?: string;
  taille?: number;
  centre?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const encre = couleur ?? c.surRougeClair;
  return (
    <PressableAnime
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={libelle}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: toucheMin, alignSelf: centre ? 'center' : 'flex-start' }, style]}
    >
      <Text style={{ fontFamily: sans(700), fontSize: taille, color: encre }}>{libelle}</Text>
      <Icone nom="chevron-d" taille={Math.round(taille * 1.15)} couleur={encre} trait={2.5} />
    </PressableAnime>
  );
}

// ─── .card ──────────────────────────────────────────────────────────────────

export function Carte({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, ombre } = useTheme();
  return (
    <View style={[{ backgroundColor: c.blanc, borderRadius: rayon.base, borderWidth: 1, borderColor: c.grisClair, marginBottom: 14, overflow: 'hidden' }, ombre('sm'), style]}>
      {children}
    </View>
  );
}

// ─── .encart-ok, .encart-info, .form-error ──────────────────────────────────

export function Encart({ genre, children, style }: {
  genre: 'ok' | 'info' | 'erreur' | 'alerte' | 'succes';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  if (genre === 'ok') {
    return (
      <View accessibilityRole="alert" style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: c.blanc, borderWidth: 1, borderColor: c.grisClair, borderRadius: rayon.md, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 24 }, style]}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.lime, marginTop: 7 }} />
        <View style={{ flex: 1 }}>{typeof children === 'string' ? <T taille={fs[4]} interligne={1.5}>{children}</T> : children}</View>
      </View>
    );
  }
  if (genre === 'info') {
    return (
      <View style={[{ backgroundColor: c.surface2, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line2, borderRadius: rayon.md, padding: 16, marginBottom: 24 }, style]}>
        {/* Un texte brut dans une View plante sur téléphone (« Text strings must be rendered within a <Text> ») : il est enveloppé, comme dans les autres genres. */}
        {typeof children === 'string' ? <T taille={fs[4]} couleur={c.grisFonce} interligne={1.5}>{children}</T> : children}
      </View>
    );
  }
  const teinte = genre === 'alerte' ? { fond: c.alerteClair, encre: c.alerte } : genre === 'succes' ? { fond: c.succesClair, encre: c.succes } : { fond: c.dangerClair, encre: c.danger };
  return (
    <View accessibilityRole="alert" style={[{ backgroundColor: teinte.fond, borderWidth: 1, borderColor: teinte.encre, borderRadius: rayon.sm, paddingVertical: 13, paddingHorizontal: 16, marginBottom: 16 }, style]}>
      {typeof children === 'string' ? <T taille={fs[4]} couleur={teinte.encre}>{children}</T> : children}
    </View>
  );
}
