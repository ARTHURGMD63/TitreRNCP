/**
 * Le design system d'Outsee, pour React Native : la référence de toutes les
 * couleurs, tailles et rayons de l'application.
 *
 * Depuis la refonte du 2026-11-16, c'est ce fichier qui fait foi, et la
 * charte qui le documente est docs/CHARTE_GRAPHIQUE_OUTSEE.md. Le site
 * (assets/css/site.css) en reprend les valeurs ; assets/css/style.css, lui,
 * garde l'ancienne palette Linkee et ne sert plus qu'au back-office.
 *
 * Deux thèmes, clair (craie) et sombre (basalte). Par défaut, l'application
 * suit le réglage du téléphone ; on le change dans Moi › Apparence.
 *
 * Les noms de jetons sont conservés tels quels — `noir`, `blanc`, `bg` — y
 * compris là où ils mentent en sombre (`noir` y vaut la craie) : c'est ce qui
 * permet de comparer une règle CSS et son équivalent natif d'un coup d'œil.
 * Le piège est désamorcé là où il compte : les couleurs de `fixe`.
 */

export type Mode = 'clair' | 'sombre';

/** Couleurs qui ne suivent JAMAIS le thème. */
export const fixe = {
  /** Un QR code est une cible optique : modules sombres sur fond clair. */
  qrSombre: '#111116',
  qrClair: '#FFFFFF',
  basalte: '#111116',
  craie: '#F2F2F5',
  /**
   * --sur-lave : texte basalte sur les aplats vifs et clairs (volt, dôme,
   * moutarde, alerte). Malgré son nom, il ne va plus sur l'accent : voir
   * surAccent.
   */
  surLave: '#111116',
  /**
   * Texte sur l'aplat d'accent (bleu #1D55F0). Le blanc y atteint 5,8:1
   * (WCAG AA, texte normal) ; le basalte n'y atteindrait que 3,2:1.
   */
  surAccent: '#FFFFFF',
  /** --sur-media : texte clair posé sur une photo. */
  surMedia: '#FFFFFF',
  /**
   * Les surfaces qui ne suivent pas le thème (panneau blanc du pass, carte
   * de résultat du scan, aperçus « Clair » et « Sombre ») : leurs couleurs
   * sont nommées ici plutôt qu'écrites en dur dans les écrans (audit U14).
   */
  blanc: '#FFFFFF',
  grisSurClair: '#55555C',
  grisFonceSurClair: '#4A4A55',
  /**
   * Le bleu du logo, #1D55F0 (refonte du 2026-11-16, qui remplace le
   * Pantone 2728 C #0047BB). C'est aussi l'accent de l'interface (le jeton
   * `rouge`, nom historique). Dans les rubriques Sport et Culture, le logo
   * prend la couleur de la rubrique (teintes()).
   *
   * La teinte reste exacte même sur basalte, où le « ee » atteint 3,2:1 :
   * choix de marque, à ne pas éclaircir en mode sombre.
   */
  logo: '#1D55F0',
  /** Refonte 2026-11 : la barre d'onglets flottante, sombre dans les deux thèmes. */
  barre: '#16161C',
  barreIcone: '#A7A7B3',
  /** Point « En cours », pastille de notification, « Squad commun ».
   *  Plus de vert dans l'application (retour du 7 décembre 2026) : le
   *  bleu « dôme ». */
  enCours: '#5B8CFF',
  notif: '#FF3B30',
  squadCommun: '#FFE58A',
  /** Voile du panneau Filtres. */
  voile: 'rgba(17,17,22,0.45)',
  /**
   * Fond des pastilles posées sur un aplat d'accent (bleu, Sport, Culture).
   * Un voile basalte et non plus blanc : le texte blanc y passe de 4,3:1
   * (voile blanc à 18 % sur le bleu) à 7,2:1, et reste au-dessus de 5,9:1
   * sur le rouge Sport.
   */
  voileAccent: 'rgba(17,17,22,0.16)',
  /** Filet d'un bouton contour posé sur un aplat d'accent ou une photo. */
  filetMedia: 'rgba(255,255,255,0.55)',
} as const;

/**
 * L'accent garde son nom de jeton historique, `rouge` (« lave » dans la
 * charte), pour ne pas toucher aux règles qui l'emploient. Il vaut le bleu du
 * logo, identique dans les deux thèmes : les aplats portent du texte craie
 * (fixe.surAccent). Sur basalte, le texte d'accent passe par `surRougeClair`,
 * un bleu éclairci, car #1D55F0 n'y atteindrait que 3,2:1.
 */
const marque = {
  rouge: '#1D55F0', // accent : le bleu Outsee (refonte 2026-11)
  rougeDeep: '#1A47C8',
  bleu: '#5B8CFF', // dôme
  bleuDeep: '#2A56C0',
  // L'ancien « volt » vert-jaune, retiré le 7 décembre 2026 (plus de vert
  // dans l'application) : un bleu glacier clair, sous texte basalte. Le
  // nom de jeton reste pour les badges enregistrés en « var(--lime) ».
  lime: '#B8CAFF',
  limeDeep: '#2A56C0',
  orange: '#FFC23D', // moutarde
  orangeDeep: '#8A5A00',
  alerteVif: '#FF4D6A',
  surLave: '#111116',
} as const;

const clair = {
  ...marque,
  bg: '#F2F2F5',
  blanc: '#FFFFFF',
  surface2: '#EDEDF1',
  noir: '#111116',
  grisFonce: '#3C3C46',
  gris: '#5A5A66',
  grisClair: '#E4E4EA',
  line2: '#D4D4DC',
  /** Texte posé sur un élément « encre » actif (chip, tuile, bouton). */
  surEncre: '#FFFFFF',

  // Une réussite se dit en bleu Outsee, plus en vert (7 décembre 2026).
  succes: '#1A47C8',
  succesClair: '#E3EAFF',
  danger: '#C4203F',
  dangerClair: '#FFE4E9',
  alerte: '#8A5A00',
  alerteClair: '#FFF1D1',

  surRougeClair: '#1A47C8',
  surBleuClair: '#2A56C0',
  surLimeClair: '#1A47C8',
  surOrangeClair: '#8A5A00',

  rougeClair: '#E3EAFF',
  bleuClair: '#E3EBFF',
  limeClair: '#E3EAFF',
  orangeClair: '#FFF1D1',
};

const sombre: typeof clair = {
  ...marque,
  bg: '#0E0E12',
  blanc: '#1C1C22',
  surface2: '#2A2A32',
  noir: '#F2F2F5',
  grisFonce: '#C9C9D3',
  gris: '#A7A7B3',
  grisClair: '#2A2A32',
  line2: '#3A3A44',
  surEncre: '#111116',

  succes: '#8FA9FF',
  succesClair: '#18213F',
  danger: '#FF4D6A',
  dangerClair: '#3A151D',
  alerte: '#FFC23D',
  alerteClair: '#33280F',

  surRougeClair: '#8FA9FF',
  surBleuClair: '#5B8CFF',
  surLimeClair: '#8FA9FF',
  surOrangeClair: '#FFC23D',

  rougeClair: '#18213F',
  bleuClair: '#18223D',
  limeClair: '#18213F',
  orangeClair: '#33280F',
};

export const couleurs = { clair, sombre } as const;
export type Couleurs = typeof clair;

function luminance(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const canal = (i: number) => {
    const v = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
}

/**
 * L'encre à poser sur un aplat dont la couleur varie (pastille, avatar,
 * badge) : craie ou basalte, celle qui contraste le plus. Une couleur qui
 * n'est pas un « #rrggbb » garde le basalte.
 */
export function encreSur(fond: string): string {
  const l = luminance(fond);
  if (l === null) return fixe.surLave;
  const lBasalte = luminance(fixe.basalte)!;
  const lCraie = luminance(fixe.craie)!;
  return (lCraie + 0.05) / (l + 0.05) > (l + 0.05) / (lBasalte + 0.05) ? fixe.surAccent : fixe.surLave;
}

/**
 * « var(--rouge) » → la couleur du thème. Les badges portent leur couleur en
 * base sous cette forme (migration v8) ; la même chaîne sert au site et ici.
 */
export function couleurCss(valeur: string | null | undefined, c: Couleurs, repli: string): string {
  if (!valeur) return repli;
  const m = /^var\(--([a-z0-9-]+)\)$/.exec(valeur.trim());
  if (!m) return valeur;
  const cle = m[1].replace(/-([a-z0-9])/g, (_, l: string) => l.toUpperCase()) as keyof Couleurs;
  return (c[cle] as string | undefined) ?? repli;
}

/** --fs-1 … --fs-10, en points. 32 : grand titre d'écran ; 26 : titre de carte ; 19 : titre de section. */
export const fs = { 1: 11, 2: 12, 3: 13, 4: 14, 5: 16, 6: 20, 7: 24, 8: 32, 9: 36, 10: 48 } as const;

/**
 * Tailles de la refonte qui ne tombent pas sur l'échelle historique.
 *
 * Resserrées le 2026-11-16 : sur un téléphone de 390 pt, la première
 * version (titre d'écran 32, titre de carte 26) ne laissait voir qu'une
 * carte d'événement par écran.
 */
export const taille = { titreEcran: 27, titreCarte: 18, titreCarteSport: 18, section: 17, surtitre: 11, secondaire: 14, chiffre: 22 } as const;

/** Interlignes, en multiples du corps (--lh-*). */
export const lh = { display: 1.2, tight: 1.2, snug: 1.3, normal: 1.5, relaxed: 1.6 } as const;

/** Interlettrages, en em (--ls-*) : à multiplier par le corps, voir ls(). */
export const lsEm = { display: -0.035, carte: -0.03, tight: -0.02, normal: 0, wide: 0.06, label: 0.06 } as const;
export const ls = (em: number, taille: number) => em * taille;

/**
 * Rayons. Refonte 2026-11 : cartes 20, personnes 18, tuiles 18, boutons et
 * chips 16, grands boutons 18, petit carré d'icône 10, barre 28. Cartes et
 * personnes resserrées le 2026-11-16 avec le reste du gabarit.
 */
export const rayon = {
  xs: 8, sm: 12, md: 16, base: 24, lg: 24, xl: 32, pill: 999,
  carte: 20, personne: 18, tuile: 18, bouton: 16, grandBouton: 18, mini: 10, barre: 28, panneau: 28,
} as const;

/** Gouttière horizontale (18 px depuis la refonte) et cible tactile. */
export const gutter = 18;
export const toucheMin = 44;

/**
 * Espacements communs des cartes (2026-11-18) : une seule mesure pour toutes
 * les cartes de liste, pleines ou accent, et pour les états vides, au lieu
 * des 14/16/18 et 24/28/36 qui variaient d'un écran à l'autre.
 *
 *  - carte : padding intérieur ; ecart : entre deux blocs d'une carte ;
 *  - entreCartes : marge sous chaque carte d'une liste ;
 *  - vide : l'état vide (« Aucune soirée ») centré dans une carte.
 */
export const espace = {
  carte: 14,
  ecart: 8,
  entreCartes: 16,
  vide: { paddingVertical: 32, paddingHorizontal: 24 },
} as const;

/**
 * Hauteurs des boutons, pour que deux boutons voisins s'alignent :
 * normal 44 (cible tactile), plein 48 (bas d'écran, feuille), fin 40
 * (dans une carte).
 */
export const hauteurBouton = { normal: 44, plein: 48, fin: 40 } as const;

/**
 * Durées et courbes des animations (en ms), partagées par Animations.tsx,
 * la feuille et le toast : une seule cadence dans toute l'application.
 */
export const duree = { appui: 90, relache: 160, apparition: 380, cascade: 45, cascadeMax: 6, feuille: 260, toast: 220 } as const;

/**
 * Les rubriques de l'application et leur couleur. Elle colore le logo, le
 * surlignage du titre, la carte principale de l'écran et les boutons
 * d'action principale.
 *
 *  - accent : l'aplat ; ce qui est posé dessus est blanc ;
 *  - accentDeep : l'aplat assombri, bas du dégradé des fiches sans photo ;
 *  - surAccent2 : le texte secondaire sur l'aplat (4,5:1 au moins) ;
 *  - doux / texteDoux : la pastille teintée (niveau, statut) et son texte.
 */
export type Rubrique = 'bleu' | 'sport' | 'culture';
export type Teintes = { accent: string; accentDeep: string; surAccent2: string; doux: string; texteDoux: string };

const TEINTES: Record<Rubrique, Record<Mode, Teintes>> = {
  bleu: {
    clair: { accent: '#1D55F0', accentDeep: '#1A47C8', surAccent2: '#E3EAFF', doux: '#E3EAFF', texteDoux: '#1A47C8' },
    sombre: { accent: '#1D55F0', accentDeep: '#1A47C8', surAccent2: '#E3EAFF', doux: '#1D2647', texteDoux: '#A9BDFF' },
  },
  sport: {
    // Sur le rouge Sport, même le blanc n'atteint que 4,6:1 : le texte
    // secondaire y reste blanc (l'ancien rose #FDE3E1 tombait à 3,8:1),
    // la hiérarchie passe par la graisse et la taille.
    clair: { accent: '#E02D24', accentDeep: '#B5211A', surAccent2: '#FFFFFF', doux: '#FDE3E1', texteDoux: '#A3160F' },
    sombre: { accent: '#E02D24', accentDeep: '#B5211A', surAccent2: '#FFFFFF', doux: '#3D1A18', texteDoux: '#FF9C96' },
  },
  culture: {
    // #EDE5FF ne donnait que 4,1:1 sur le violet ; #F7F2FF atteint 4,6:1.
    clair: { accent: '#7B4DF2', accentDeep: '#5B3BB5', surAccent2: '#F7F2FF', doux: '#EDE5FF', texteDoux: '#5B3BB5' },
    sombre: { accent: '#7B4DF2', accentDeep: '#5B3BB5', surAccent2: '#F7F2FF', doux: '#2C2250', texteDoux: '#C7B3FF' },
  },
};

export function teintes(r: Rubrique, mode: Mode): Teintes {
  return TEINTES[r][mode];
}

/** Les couleurs des confettis, en plus de l'accent de la rubrique. */
export const couleursConfettis = ['#FF8A3D', '#FFB020', '#1D55F0', '#F0508A', '#8B5CF6'] as const;

/**
 * Familles typographiques, une par graisse : React Native ne synthétise pas
 * les graisses d'une police chargée, il faut nommer le fichier.
 *
 * Refonte 2026-11 : une seule police, Onest (400 à 700), sur toute
 * l'application. Les anciens noms de rôles (display, sans, mono) restent pour
 * ne pas toucher aux écrans qui les emploient.
 */
export const police = {
  display: 'Onest_700Bold',
  displayRegular: 'Onest_400Regular',
  sans400: 'Onest_400Regular',
  sans500: 'Onest_500Medium',
  sans600: 'Onest_600SemiBold',
  sans700: 'Onest_700Bold',
  sans600Italique: 'Onest_600SemiBold',
  mono400: 'Onest_500Medium',
  mono500: 'Onest_500Medium',
  mono600: 'Onest_600SemiBold',
} as const;

export function sans(poids: 400 | 500 | 600 | 700 = 400): string {
  return { 400: police.sans400, 500: police.sans500, 600: police.sans600, 700: police.sans700 }[poids];
}
export function mono(poids: 400 | 500 | 600 = 500): string {
  return { 400: police.mono400, 500: police.mono500, 600: police.mono600 }[poids];
}

/**
 * Ombres. Refonte : elles sont rares — seulement ce qui flotte (barre
 * d'onglets, bouton « + Créer ») et la carte accent principale (halo()).
 * sm et base ne dessinent donc plus rien.
 */
export function ombre(mode: Mode, niveau: 'sm' | 'base' | 'lg') {
  if (niveau !== 'lg') return {};
  if (mode === 'sombre') {
    return { shadowColor: '#000', shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 12 };
  }
  return { shadowColor: '#111116', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.14, shadowRadius: 22, elevation: 10 };
}

/** L'ombre colorée de la carte accent principale. */
export function halo(couleur: string) {
  return { shadowColor: couleur, shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.3, shadowRadius: 22, elevation: 10 } as const;
}

/** --halo-lave : carte flash, pass actif — désormais l'accent bleu. */
export const haloLave = halo('#1D55F0');

/**
 * Les statuts d'une soirée (retour du 2026-12-09) : la pastille et le halo
 * de la carte, pour qu'une offre flash, une soirée commencée ou une mise en
 * avant se repèrent d'un coup d'œil. Pas de vert (retour du 7 décembre) :
 * « En cours » garde son bleu dôme. Texte basalte sur les trois (5,9:1 au
 * moins).
 */
export const statuts = {
  flash: { couleur: '#FF5424', encre: '#111116', libelle: 'Flash' },
  en_cours: { couleur: '#5B8CFF', encre: '#111116', libelle: 'En cours' },
  une: { couleur: '#FFC23D', encre: '#111116', libelle: 'À la une' },
} as const;

/** Le halo d'une carte à statut : un filet de sa couleur et une lueur autour. */
export function haloStatut(couleur: string) {
  return { borderWidth: 2, borderColor: couleur, boxShadow: `0 0 0 4px ${couleur}2E, 0 10px 28px ${couleur}59` } as const;
}
