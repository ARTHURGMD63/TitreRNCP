/**
 * Règles pures des longues listes : pagination par tranches et
 * rechargement au retour sur un écran. Sans React ni React Native, pour être
 * testées par `npm test`.
 */

/**
 * Ajoute une page à la suite de la liste, sans doublon.
 *
 * Le fil est paginé par décalage (?tranche=1) : une soirée publiée entre deux
 * appels décale tout d'un cran, et la dernière carte de la page 1 revient en
 * tête de la page 2. On la garde à sa première place.
 */
export function ajouterSansDoublon<T extends { id: number }>(liste: readonly T[], page: readonly T[]): T[] {
  const vus = new Set(liste.map((e) => e.id));
  return [...liste, ...page.filter((e) => !vus.has(e.id))];
}

// ─── Fraîcheur des écrans ────────────────────────────────────────────────────

/**
 * Nombre d'écritures envoyées au serveur depuis le lancement (inscription,
 * désinscription, abonnement…). Chaque requête autre que GET l'augmente
 * (api.ts) ; un écran qui revient au premier plan sait ainsi si quelque
 * chose a pu changer ce qu'il affiche.
 */
let ecritures = 0;

export function noterEcriture(): void {
  ecritures++;
}

export function versionEcritures(): number {
  return ecritures;
}

/** Au-delà, un écran se recharge au retour même sans écriture : d'autres ont pu s'inscrire. */
export const AGE_MAX_AU_RETOUR = 60_000;

export type DernierChargement = { le: number; version: number } | null;

/**
 * Faut-il recharger un écran qui revient au premier plan ?
 *
 * Oui s'il n'a jamais chargé, si ses données ont plus d'une minute, ou si une
 * écriture a eu lieu depuis (un pass annulé depuis l'onglet Pass doit
 * remettre « S'inscrire » sur la carte du fil). Sinon, non : passer d'un
 * onglet à l'autre ne relance plus deux requêtes et toutes les animations.
 */
export function aRecharger(dernier: DernierChargement, maintenant: number, version: number, ageMax = AGE_MAX_AU_RETOUR): boolean {
  if (dernier === null) return true;
  if (version !== dernier.version) return true;
  return maintenant - dernier.le >= ageMax;
}
