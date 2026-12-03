/**
 * Les règles des écrans de l'espace pro et de l'administration, sorties des
 * écrans pour être testées sans téléphone (tests/reglesPro.test.ts).
 *
 * Aucune dépendance à React Native ici : seulement des calculs.
 */

// ─── Listes longues ─────────────────────────────────────────────────────────

/**
 * Lignes affichées d'un coup dans une liste longue (inscrits d'une soirée,
 * signalements, erreurs…). Les écrans défilent dans le ScrollView d'`Ecran`
 * (ou d'une `Feuille`) : une FlatList n'y virtualiserait rien. 300 à 500
 * lignes rendues d'un coup figeaient l'écran ; on en montre 50, puis 50 de
 * plus à chaque « Voir plus ».
 */
export const PAS_LISTE = 50;

/** Les lignes à rendre sous le plafond, et combien restent cachées. */
export function tranche<T>(liste: readonly T[], plafond: number): { visibles: readonly T[]; reste: number } {
  const n = Math.max(0, Math.floor(plafond));
  if (liste.length <= n) return { visibles: liste, reste: 0 };
  return { visibles: liste.slice(0, n), reste: liste.length - n };
}

/** Le plafond après un « Voir plus » : un pas de plus, sans dépasser la liste. */
export function plafondSuivant(plafond: number, total: number, pas: number = PAS_LISTE): number {
  return Math.max(plafond, Math.min(total, plafond + pas));
}

/** Le libellé du bouton, avec ce qui reste à voir. */
export function libelleVoirPlus(reste: number): string {
  return reste > 0 ? `Voir plus (${reste})` : 'Voir plus';
}

// ─── Recherche tapée ────────────────────────────────────────────────────────

/** Pause après la dernière frappe avant de lancer une recherche (ms). */
export const DELAI_RECHERCHE = 300;

// ─── Formulaire rechargé au retour sur l'écran ──────────────────────────────

/**
 * La valeur d'un champ quand le serveur renvoie la fiche (retour sur
 * l'écran) : celle du serveur si l'utilisateur n'a pas touché au champ
 * depuis le dernier chargement ou le dernier enregistrement, sinon sa saisie.
 * Avant, revenir sur « Moi » effaçait une modification pas encore enregistrée.
 *
 * `reference` : la valeur connue du serveur au chargement précédent ;
 * `undefined` au tout premier chargement (le serveur l'emporte).
 */
export function reprendreChamp<T>(
  serveur: T,
  saisie: T,
  reference: T | undefined,
  egal: (a: T, b: T) => boolean = Object.is,
): T {
  if (reference === undefined) return serveur;
  return egal(saisie, reference) ? serveur : saisie;
}

/** Deux positions sur la carte (ou leur absence) sont-elles la même ? */
export function memePosition(
  a: { latitude: number; longitude: number } | null,
  b: { latitude: number; longitude: number } | null,
): boolean {
  if (a === null || b === null) return a === b;
  return a.latitude === b.latitude && a.longitude === b.longitude;
}

// ─── Type d'établissement (onglets de l'espace pro) ─────────────────────────

/** Un club sportif a l'onglet Terrains et pas le bouton « Créer une soirée ». */
export function estUnClub(type: string | null | undefined): boolean {
  return type === 'club';
}

type EcouteurType = (type: string) => void;
const ecouteursType = new Set<EcouteurType>();

/**
 * Le type d'établissement vient d'être lu ou enregistré (écran Moi) : les
 * onglets de l'espace pro, lus une fois au montage, se mettent à jour sans
 * redémarrer l'application.
 */
export function annoncerTypeEtablissement(type: string): void {
  ecouteursType.forEach((f) => f(type));
}

/** S'abonne aux changements de type ; rend la fonction de désabonnement. */
export function ecouterTypeEtablissement(f: EcouteurType): () => void {
  ecouteursType.add(f);
  return () => { ecouteursType.delete(f); };
}

// ─── Confirmations ──────────────────────────────────────────────────────────

/** Avant de refuser une invitation à co-organiser : le refus est définitif. */
export function questionRefusCollaboration(hote: string, titre: string): string {
  return `Refuser l'invitation de ${hote} à co-organiser « ${titre} » ? Elle ne pourra plus être acceptée.`;
}

/** Avant de classer un signalement : il quitte la liste « À traiter ». */
export function questionSignalementTraite(prenom: string, nom: string): string {
  return `Marquer le signalement visant ${prenom} ${nom} comme traité ? Il quittera la liste « À traiter ».`;
}
