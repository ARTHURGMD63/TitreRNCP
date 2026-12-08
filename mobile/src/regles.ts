/**
 * Les règles des écrans critiques — connexion, inscription à une soirée, scan
 * des pass — sorties des composants pour pouvoir être testées sans téléphone
 * ni React Native (tests/regles.test.ts). Aucun import : ce fichier doit rester
 * exécutable tel quel par le lanceur de tests de Node.
 */

// ─── Connexion ──────────────────────────────────────────────────────────────

/**
 * La phrase affichée quand la connexion échoue. Mêmes textes que le site :
 * « Email ou mot de passe incorrect. » ne dit jamais lequel des deux est faux.
 *
 * @param erreur le code et le message d'une ErreurApi, ou null pour toute
 *               autre panne (réseau, exception inattendue).
 */
export function messageConnexion(erreur: { code: string; message: string } | null): string {
  if (!erreur) return 'Connexion impossible.';
  if (erreur.code === 'identifiants') return 'Email ou mot de passe incorrect.';
  if (erreur.code === 'totp_requis') return "Saisis le code de vérification de ton application d'authentification.";
  if (erreur.code === 'totp_invalide') return 'Code de vérification incorrect.';
  if (erreur.code === 'trop_de_tentatives') return 'Trop de tentatives. Réessaye dans 15 minutes.';
  return erreur.message;
}

/** Les deux champs doivent être remplis ; l'email se juge sans ses espaces. */
export function connexionComplete(email: string, motDePasse: string): boolean {
  return email.trim() !== '' && motDePasse !== '';
}

// ─── Inscription à une soirée ───────────────────────────────────────────────

export type EtatInscription = 'libre' | 'attente' | 'vient';

/**
 * Le texte du bouton de la fiche d'une soirée. Une soirée déjà complète le
 * dit d'emblée, sans attendre le refus du serveur.
 */
export function libelleInscription(etat: EtatInscription, dejaInscrit: boolean, libelleErreur: string | null, complet = false, closes = false, ageRefuse: number | null = null): string {
  if (etat === 'vient') return 'Inscrit';
  if (dejaInscrit) return 'Tu es inscrit·e';
  if (ageRefuse !== null) return `Réservé aux ${ageRefuse} ans et plus`;
  if (closes) return 'Inscriptions closes';
  if (complet) return 'Complet';
  return libelleErreur ?? "Rejoindre l'événement";
}

/**
 * Le bouton court d'une carte du fil : l'âge passe avant la clôture et le
 * complet, comme sur la fiche (libelleInscription).
 */
export function libelleBoutonCarte(o: { inscrit: boolean; complet: boolean; closes: boolean; ageRefuse: number | null; libelleErreur: string | null }): { libelle: string; desactive: boolean } {
  if (o.inscrit) return { libelle: 'Inscrit', desactive: true };
  if (o.ageRefuse !== null) return { libelle: `${o.ageRefuse} ans et +`, desactive: true };
  if (o.complet) return { libelle: 'Complet', desactive: true };
  if (o.closes) return { libelle: 'Clos', desactive: true };
  return { libelle: o.libelleErreur ?? "S'inscrire", desactive: false };
}

// ─── Âge minimum (v44) ─────────────────────────────────────────────────────

/** L'âge minimum d'un événement ; 18 quand le serveur ne le dit pas (ancienne version). */
export function ageMinimum(e: { age_minimum?: number | null }): number {
  const n = Number(e.age_minimum);
  return Number.isFinite(n) && n >= 18 ? Math.floor(n) : 18;
}

/** « 21 ans et plus » sur une pastille ; rien pour le 18 de base, déjà la règle de toute l'app. */
export function pastilleAgeMinimum(e: { age_minimum?: number | null }): string | null {
  const n = ageMinimum(e);
  return n > 18 ? `${n} ans et plus` : null;
}

/** L'avertissement affiché sur chaque événement : l'établissement reste maître de son entrée. */
export function avertissementEntree(e: { age_minimum?: number | null }): string {
  return `Âge minimum : ${ageMinimum(e)} ans. Pièce d'identité exigée à l'entrée. `
    + "L'établissement reste seul juge de l'accès (âge, tenue, comportement, capacité) : "
    + "si tu as obtenu ou acheté ton billet et qu'il te refuse l'entrée, Outsee n'en est pas responsable.";
}

/**
 * Ce que devient le bouton après un refus. Une réponse du serveur (statut
 * non nul) donne sa phrase au bouton — « Complet », « Déjà inscrit » — ;
 * une panne réseau (statut 0) lui laisse une invitation à réessayer.
 */
export function libelleApresEchecInscription(statut: number | null, message: string): string {
  return statut !== null && statut !== 0 ? message : 'Je rejoins';
}

// ─── Scan des pass ──────────────────────────────────────────────────────────

type Presence = { id: number };

/**
 * L'identifiant d'événement reçu dans l'adresse d'un écran (`?evenementId=`),
 * ou null s'il n'en est pas un : uniquement des chiffres, strictement
 * positif. Number() acceptait tout — « », « 1e3 », « 0x1F » — et un
 * paramètre absent devenait NaN envoyé au serveur (constat BUG-07).
 */
export function lireIdEvenement(brut: string | string[] | null | undefined): number | null {
  const valeur = Array.isArray(brut) ? brut[0] : brut;
  if (typeof valeur !== 'string' || !/^\d{1,9}$/.test(valeur)) return null;
  const id = Number(valeur);
  return id > 0 ? id : null;
}

/** Ajoute une personne en tête de la liste des check-in, sans doublon. */
export function ajouterCheckin<T extends Presence>(liste: readonly T[], personne: T): T[] {
  return [personne, ...liste.filter((p) => p.id !== personne.id)];
}

/**
 * Coche un inscrit dans la liste du scanner, sans attendre le serveur.
 * Un inscrit inconnu de la liste (chargée avant son inscription) n'y est pas
 * ajouté : la liste se recharge à la prochaine ouverture.
 */
export function marquerPresent<T extends { inscription_id: number; present: boolean; checkin_le: string | null }>(
  liste: readonly T[], inscriptionId: number | undefined, quand: string | null,
): T[] {
  if (inscriptionId === undefined) return [...liste];
  return liste.map((i) => (i.inscription_id === inscriptionId ? { ...i, present: true, checkin_le: i.checkin_le ?? quand } : i));
}

/** « Entré·e à 22h14 » : l'heure du scan d'un inscrit, null s'il n'est pas entré. */
export function heureEntree(checkinLe: string | null | undefined): string | null {
  const m = /[ T](\d{2}):(\d{2})/.exec(checkinLe ?? '');
  return m ? `Entré·e à ${m[1]}h${m[2]}` : null;
}

/** Retire de la liste des invités à valider celui qui vient de l'être. */
export function retirerInvite<T extends { inscription_id: number }>(liste: readonly T[] | null, inscriptionId: number): T[] {
  return (liste ?? []).filter((i) => i.inscription_id !== inscriptionId);
}

/** Les préfixes qu'un pass a portés au fil des noms de l'application. */
const PREFIXES_PASS = ['outsee:', 'linkee:', 'studentlink:'];

/**
 * Le code d'un pass lu dans un QR code, ou null si ce n'en est pas un.
 *
 * Un pass encode « outsee:<64 caractères hexadécimaux> » (api/inscrire.php :
 * bin2hex(random_bytes(32))). Les anciens préfixes restent acceptés, comme par
 * le serveur (api/v1/partenaire_scan.php). Tout le reste — l'adresse d'un
 * site, le QR d'un menu, un code abîmé — est écarté sur place : inutile
 * d'interroger le serveur, et le message dit pourquoi.
 */
export function lireCodePass(brut: string | null | undefined): string | null {
  let code = (brut ?? '').trim();
  const prefixe = PREFIXES_PASS.find((p) => code.toLowerCase().startsWith(p));
  if (prefixe) code = code.slice(prefixe.length).trim();
  return /^[0-9a-f]{64}$/i.test(code) ? code.toLowerCase() : null;
}

/** Le message sur fond d'écran du scanner après un QR code refusé. */
export function messageEchecScan(erreur: { message: string; code?: string } | null): string {
  if (!erreur) return 'Erreur de connexion';
  if (erreur.code === 'reseau' || erreur.code === 'delai') {
    return 'Pas de connexion : pass non validé. Réessaie, ou valide à la main.';
  }
  return erreur.message;
}

/**
 * « Né·e le 12/03/2005 · 21 ans » : ce que l'accueil compare à la pièce
 * d'identité. « 21 ans » seul quand le serveur ne donne pas la date (pass
 * validé à la main, sans le QR). Null si l'on ne sait rien.
 */
export function ligneNaissance(p: { date_naissance?: string | null; age?: number | null }): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.date_naissance ?? '');
  if (!m) return typeof p.age === 'number' ? `${p.age} ans` : null;
  const age = typeof p.age === 'number' ? `, ${p.age} ans` : '';
  return `Né·e le ${m[3]}/${m[2]}/${m[1]}${age}`;
}

/**
 * La personne refusée pour son âge, lue dans le corps du refus du scan
 * (code « age_insuffisant ») ; null pour tout autre refus.
 */
export function personneRefuseeAge<P>(erreur: { code?: string; donnees?: Record<string, unknown> } | null): P | null {
  if (!erreur || erreur.code !== 'age_insuffisant') return null;
  const p = erreur.donnees?.personne;
  return p && typeof p === 'object' ? (p as P) : null;
}

/** Un refus pour l'âge reste affiché plus longtemps : l'accueil doit le lire et l'expliquer. */
export const DELAI_REFUS_AGE = 4500;

/** Le refus d'un QR code qui n'est pas un pass Outsee. */
export const MESSAGE_QR_ETRANGER = "Ce QR code n'est pas un pass Outsee.";

/**
 * Combien de temps le résultat d'un scan reste affiché avant de réarmer la
 * caméra. Un succès reste un peu plus : l'accueil doit avoir le temps de lire
 * le nom ; sans ce délai, le même QR code, encore devant l'objectif, serait
 * scanné deux fois.
 */
export function delaiResultatScan(succes: boolean): number {
  return succes ? 2200 : 2000;
}

// ─── Carte des soirées ──────────────────────────────────────────────────────

/**
 * Le nombre d'inscrits à partir duquel un repère de la carte change de
 * couleur : calme en dessous de 10, puis ça monte, chaud, et plein à craquer.
 * Un nombre absolu, pas un taux de remplissage : une soirée sans quota a
 * quand même une affluence.
 */
export const SEUILS_AFFLUENCE = [10, 30, 60] as const;

export type PalierAffluence = 0 | 1 | 2 | 3;

/** Le palier d'affluence d'une soirée, de 0 (calme) à 3 (plein à craquer). */
export function palierAffluence(inscrits: number): PalierAffluence {
  if (inscrits >= SEUILS_AFFLUENCE[2]) return 3;
  if (inscrits >= SEUILS_AFFLUENCE[1]) return 2;
  if (inscrits >= SEUILS_AFFLUENCE[0]) return 1;
  return 0;
}

/** Les libellés de la légende, un par palier : « < 10 », « 10+ », « 30+ », « 60+ ». */
export function libellesAffluence(): string[] {
  return [`< ${SEUILS_AFFLUENCE[0]}`, ...SEUILS_AFFLUENCE.map((s) => `${s}+`)];
}

/** « Aucun inscrit », « 1 inscrit », « 42 inscrits ». */
export function libelleInscrits(inscrits: number): string {
  if (inscrits <= 0) return 'Aucun inscrit';
  return `${inscrits} inscrit${inscrits > 1 ? 's' : ''}`;
}

// ─── Sport ──────────────────────────────────────────────────────────────────

/**
 * Un montant en euros, à la française : « 12 € », « 12,50 € », « 1 250 € ».
 * La seule mise en forme des euros de l'application (constat MOB-14) :
 * espace simple pour les milliers comme nombre() (format.ts), décimales
 * seulement quand il y a des centimes.
 */
export function formatEuros(montant: number): string {
  const arrondi = Math.round(montant * 100) / 100;
  const [entier, centimes] = Math.abs(arrondi).toFixed(2).split('.');
  const milliers = entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${arrondi < 0 ? '-' : ''}${milliers}${centimes === '00' ? '' : ',' + centimes} €`;
}

/** « Gratuit », « 5 € », « 7,50 € » : le prix d'une entrée Culture. */
export function libellePrix(prix: number): string {
  return prix <= 0 ? 'Gratuit' : formatEuros(prix);
}

/**
 * Le prix d'un événement tel que l'étudiant le paie : le prix habituel fixé
 * par l'établissement, moins la réduction. `null` quand aucun prix n'est
 * renseigné ou que l'entrée est gratuite (la mention « Gratuit » existe déjà).
 */
export function prixEvenement(ev: { prix_normal: number | null; reduction: number | null; is_gratuit: boolean }): { final: string; barre: string | null } | null {
  const normal = ev.prix_normal ?? 0;
  if (ev.is_gratuit || normal <= 0) return null;
  const reduction = Math.max(0, Math.min(100, ev.reduction ?? 0));
  if (reduction <= 0) return { final: formatEuros(normal), barre: null };
  return { final: formatEuros(normal * (1 - reduction / 100)), barre: formatEuros(normal) };
}

/**
 * La part de chacun : le club fixe le prix du terrain, l'application le
 * divise par le nombre de joueurs d'une partie complète. Le paiement se fait
 * au club, d'où « sur place ».
 */
export function prixParJoueur(prixTerrain: number, joueurs: number): string {
  if (prixTerrain <= 0) return 'Gratuit';
  if (joueurs <= 1) return `${formatEuros(prixTerrain)} sur place`;
  return `${formatEuros(prixTerrain / joueurs)} / joueur sur place`;
}

/** « Complet », « 1 place », « 3 places ». */
export function libellePlaces(restantes: number): string {
  if (restantes <= 0) return 'Complet';
  return `${restantes} place${restantes > 1 ? 's' : ''}`;
}

/** Combien d'amis on peut ajouter en réservant : le terrain moins soi-même. */
export function amisMax(joueursTerrain: number): number {
  return Math.max(0, joueursTerrain - 1);
}

/**
 * Une partie passe-t-elle le filtre de niveau ? « Tous » d'un côté ou de
 * l'autre laisse tout passer : une partie « tous niveaux » accueille un
 * débutant comme un avancé.
 */
export function niveauCompatible(niveauPartie: string, filtre: string): boolean {
  return filtre === 'tous' || niveauPartie === 'tous' || niveauPartie === filtre;
}

/** L'étiquette de visibilité d'un événement d'étudiant. */
export function libelleVisibilite(visibilite: 'public' | 'abonnes' | undefined): string {
  return visibilite === 'public' ? 'Public' : 'Abonnés';
}

function versMinutes(heure: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(heure.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mn = Number(m[2]);
  if (h > 23 || mn > 59) return null;
  return h * 60 + mn;
}

function versHeure(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * Les jours d'une publication récurrente : le premier jour, puis le même jour
 * les semaines suivantes. `semaines` = 1 ne publie que le premier.
 */
export function joursRecurrents(premier: string, semaines: number): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(premier);
  if (!m) return [];
  const base = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const n = Math.max(1, Math.min(12, Math.floor(semaines)));
  return Array.from({ length: n }, (_, i) => new Date(base + i * 7 * 86400000).toISOString().slice(0, 10));
}

/**
 * Les débuts de créneaux à publier : de `de` à `a`, un créneau toutes les
 * `dureeMin` minutes, chacun devant se terminer au plus tard à `a`. Renvoie
 * « 2026-11-15 10:00 », le format qu'attend club_creneaux.php.
 */
export function debutsCreneaux(jours: string[], de: string, a: string, dureeMin: number): string[] {
  const debut = versMinutes(de);
  const fin = versMinutes(a);
  if (debut === null || fin === null || dureeMin < 15 || fin <= debut) return [];
  const heures: string[] = [];
  for (let t = debut; t + dureeMin <= fin; t += dureeMin) heures.push(versHeure(t));
  return jours.flatMap((j) => heures.map((h) => `${j} ${h}`));
}

/**
 * Un lien externe qu'on accepte d'ouvrir : adresse web http(s) seulement.
 * Le serveur le vérifie déjà ; l'application ne fait pas confiance à une
 * ancienne ligne ou à une saisie mal contrôlée (« intent: » lance une autre
 * application sur Android ; audit MOB-5).
 */
export function lienWebSur(lien: string | null | undefined): lien is string {
  return typeof lien === 'string' && /^https?:\/\/[^\s]+$/i.test(lien.trim());
}

// ─── Champs numériques d'un formulaire ──────────────────────────────────────

/**
 * Un nombre tapé au clavier : la virgule décimale française est acceptée,
 * les espaces (« 1 000 ») ignorés. NaN si ce n'est pas un nombre.
 */
export function nombreSaisi(texte: string): number {
  // \s couvre aussi les espaces insécables qu'iOS insère dans « 1 000 ».
  const net = texte.replace(/\s/g, '').replace(',', '.');
  return net === '' ? NaN : Number(net);
}

/**
 * Le premier champ hors bornes d'un événement, en message lisible ; null si
 * tout va bien. Mêmes bornes que partenaire_evenement.php.
 */
export function champNumeriqueInvalide(n: { quota: number; age: number; prix: number; reduction: number }): string | null {
  if (!Number.isInteger(n.quota) || n.quota < 1 || n.quota > 10000) return 'Le nombre de places doit être un entier entre 1 et 10 000.';
  if (!Number.isInteger(n.age) || n.age < 18 || n.age > 99) return "L'âge minimum doit être un entier entre 18 et 99.";
  if (!Number.isFinite(n.prix) || n.prix < 0 || n.prix > 10000) return 'Le prix doit être un montant positif (ex. 12,50).';
  if (!Number.isInteger(n.reduction) || n.reduction < 0 || n.reduction > 100) return 'La réduction doit être un pourcentage entre 0 et 100.';
  return null;
}

// ─── Inscription : contrôle avant l'envoi du SMS ────────────────────────────

/**
 * Le premier refus que le serveur opposerait à l'inscription (mêmes messages
 * qu'api/v1/inscription.php), ou null. Vérifié AVANT d'envoyer le code SMS :
 * sinon un SMS payant partait, puis l'étudiant découvrait qu'il manquait les
 * CGU — et après trois essais, le numéro était bloqué une heure.
 */
export function refusInscription(champs: {
  type: 'etudiant' | 'partenaire';
  prenom: string; nom: string; email: string; motDePasse: string;
  age: number | null; cgu: boolean; etablissementNom: string;
}): string | null {
  if (!champs.prenom.trim() || !champs.nom.trim() || !champs.email.trim() || !champs.motDePasse) {
    return 'Merci de remplir tous les champs obligatoires.';
  }
  if (champs.type === 'partenaire' && !champs.etablissementNom.trim()) return 'Merci d’indiquer le nom de ton établissement.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(champs.email.trim())) return "Cette adresse e-mail n'est pas valide.";
  if (champs.motDePasse.length < 8) return 'Le mot de passe doit faire au moins 8 caractères.';
  if (champs.age === null || champs.age > 120) return 'Merci d’indiquer une date de naissance valide.';
  if (champs.age < 18) return 'Outsee est réservée aux personnes majeures : l’inscription n’est pas possible avant 18 ans.';
  if (!champs.cgu) return 'Merci d’accepter les conditions générales pour continuer.';
  return null;
}

/**
 * La couleur d'un événement : celle de sa rubrique, partout — la carte de la
 * liste et la fiche. Une partie de club (champ `sport`) est rouge Sport, une
 * soirée est bleu Outsee. Avant, la carte prenait la couleur de sa catégorie
 * (violet pour une boîte, bleu par défaut pour le foot) et la fiche celle de
 * la rubrique : la couverture changeait de couleur à l'ouverture (essai du
 * 2026-12-08).
 */
export function rubriqueEvenement(e: { sport?: string | null }): 'sport' | 'bleu' {
  return e.sport ? 'sport' : 'bleu';
}

/**
 * Le lien « Itinéraire » d'un lieu : Plans sur iOS, l'application de cartes
 * par défaut ailleurs (geo:), sur sa position si elle est connue, sinon sur
 * son adresse. null quand on ne sait pas où il est.
 */
export function lienItineraire(
  os: string,
  lieu: { nom: string; adresse: string; ville: string; latitude: number | null; longitude: number | null },
): string | null {
  const adresse = [lieu.adresse, lieu.ville].map((x) => x.trim()).filter(Boolean).join(', ');
  const position = lieu.latitude !== null && lieu.longitude !== null ? `${lieu.latitude},${lieu.longitude}` : null;
  if (!position && !adresse) return null;
  if (os === 'ios') {
    return position
      ? `https://maps.apple.com/?ll=${position}&q=${encodeURIComponent(lieu.nom)}`
      : `https://maps.apple.com/?q=${encodeURIComponent(`${lieu.nom}, ${adresse}`)}`;
  }
  return position
    ? `geo:${position}?q=${position}(${encodeURIComponent(lieu.nom)})`
    : `geo:0,0?q=${encodeURIComponent(`${lieu.nom}, ${adresse}`)}`;
}

/**
 * Ce qui distingue une soirée dans le fil (retour du 2026-12-09) : une offre
 * flash encore valable, une soirée commencée, une mise en avant payée. Par
 * ordre d'importance : le halo de la carte prend la couleur du premier.
 */
export type StatutCarte = 'flash' | 'en_cours' | 'une';

export function statutsCarte(etat: { flash: boolean; enCours: boolean; sponsorise: boolean }): StatutCarte[] {
  const statuts: StatutCarte[] = [];
  if (etat.flash) statuts.push('flash');
  if (etat.enCours) statuts.push('en_cours');
  if (etat.sponsorise) statuts.push('une');
  return statuts;
}

/** Les filtres de statut d'Explorer, dans l'ordre de la rangée de puces. */
export const FILTRES_STATUT: { code: StatutCarte; libelle: string }[] = [
  { code: 'en_cours', libelle: 'En cours' },
  { code: 'flash', libelle: 'Flash' },
  { code: 'une', libelle: 'À la une' },
];
