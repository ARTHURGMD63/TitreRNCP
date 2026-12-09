/** Formes renvoyées par l'API à l'espace établissement. */

import type {
  Collaborateur,
} from './types';

export type PersonneCheckin = {
  id: number;
  prenom: string;
  nom: string;
  ecole: string | null;
  promo: string | null;
  photo_url: string | null;
  checkin_le: string | null;
};

/** La personne que le scan vient de lire : de quoi contrôler son identité à l'entrée. */
export type PersonneScannee = {
  id: number;
  prenom: string;
  nom: string;
  ecole: string | null;
  promo: string | null;
  photo_url: string | null;
  /** AAAA-MM-JJ ; null pour un compte antérieur à la vérification de l'âge. */
  date_naissance?: string | null;
  /** Âge le jour de l'événement. */
  age?: number | null;
  numero_billet?: string | null;
  inscription_id?: number;
};

/** Un inscrit de la liste du scanner : coché quand il est entré. */
export type InscritScan = {
  inscription_id: number;
  id: number;
  prenom: string;
  nom: string;
  ecole: string | null;
  promo: string | null;
  photo_url: string | null;
  present: boolean;
  checkin_le: string | null;
};

/** api/v1/partenaire_checkins.php : les entrées d'UN événement, celui qu'on scanne. */
export type ReponseCheckinsPartenaire = {
  evenement: { id: number; titre: string };
  compteurs: { inscrits: number; checkin: number; total: number; places: number };
  checkins: PersonneCheckin[];
  /** Tous les inscrits, entrés ou non ; absent d'un ancien serveur. */
  inscrits?: InscritScan[];
};

export type ReponseDashboardPartenaire = {
  etablissement: { id: number; nom: string; ville: string };
  evenement: { id: number; titre: string; date_heure: string } | null;
  usage: UsageMoisPartenaire;
  offre: { code: string; libelle: string; essai_jusquau: string | null };
  stats: {
    inscrits: number;
    checkin: number;
    total: number;
    places: number;
    /** Part des inscrits déjà scannés ; null tant qu'il n'y a pas d'inscrit. */
    taux_presence: number | null;
    ecoles: { nom: string; pourcentage: number }[];
    graphe: { labels: string[]; valeurs: number[] };
    recentes: { prenom: string; nom: string; ecole: string | null; promo: string | null; photo_url: string | null; heure: string }[];
    checkins: PersonneCheckin[];
  };
};

/** Ce que l'établissement a consommé et payé en plus ce mois-ci. */
export type UsageMoisPartenaire = {
  mois: string;
  evenements: {
    publies: number;
    quota: number;
    restants: number;
    supplementaires: number;
    /** Total HT des événements supplémentaires du mois. */
    a_payer: number;
    prix_supplement: number;
  };
  flash: { utilises: number; quota: number | null; restants: number | null };
  mises_en_avant: { offertes_droit: number; offertes_restantes: number; achetees: number; cout: number };
  /** Supplément d'événements + posts sponsorisés payants, HT. */
  achats_total: number;
};

export type EvenementPartenaire = {
  id: number;
  titre: string;
  type: string;
  sport: string | null;
  format: string | null;
  date_heure: string;
  quota: number;
  inscrits: number;
  checkin: number;
  reduction: number | null;
  is_gratuit: boolean;
  is_flash: boolean;
  is_sponsorise: boolean;
  sponsorise_actif: boolean;
  sponsor_debut: string | null;
  sponsor_jusqu_au: string | null;
  sponsor_restant_s: number | null;
  supplement_tarif: number;
  sponsor_tarif: number;
  statut: 'passe' | 'complet' | 'actif' | 'annule';
  annule_le?: string | null;
  annule_motif?: string | null;
  /** L'établissement invité à co-organiser, et sa réponse. */
  collaboration?: CollaborationEnvoyee | null;
};

export type StatutCollaboration = 'en_attente' | 'acceptee' | 'refusee';
/** L'invitation à co-organiser qu'un hôte a envoyée pour son événement. */
export type CollaborationEnvoyee = Collaborateur & { statut: StatutCollaboration };
/** Un établissement qu'on peut inviter à co-organiser. */
export type EtablissementInvitable = Collaborateur & { ville: string };
/** Une invitation reçue : en attente, ou une collaboration acceptée à venir. */
export type InvitationCollaboration = {
  id: number;
  statut: 'en_attente' | 'acceptee';
  invite_le: string;
  evenement: { id: number; titre: string; date_heure: string; date_fin: string | null; lieu: string };
  hote: Collaborateur;
};

export type FormulePartenaire = { code: string; nom: string; tarif: number; resume: string; heures: number; notifications: number; offrable?: boolean };

export type EvenementFormulairePartenaire = {
  id: number;
  titre: string;
  description: string;
  type: string;
  style_musique: string | null;
  sport: string | null;
  format: string | null;
  date_heure: string;
  date_fin: string | null;
  /** Clôture anticipée des inscriptions (v38) ; null : jusqu'au début. */
  inscriptions_jusqu_au?: string | null;
  /** Âge minimum (v44), 18 à 99. */
  age_minimum?: number;
  quota: number;
  reduction: number;
  prix_normal: number;
  is_flash: boolean;
  flash_expiry: string | null;
  is_gratuit: boolean;
  lieu: string;
  is_sponsorise: boolean;
  sponsor_formule: string | null;
  sponsor_notifications: string[];
  sponsor_notifications_envoyees: string[];
  /** La mise en avant court encore : payée jusqu'à sa fin, elle ne se change ni ne se retire. */
  sponsor_actif: boolean;
  sponsor_termine: boolean;
  sponsor_jusqu_au: string | null;
  sponsor_debut: string | null;
  sponsor_restant_s: number | null;
  supplement_tarif: number;
  /** L'établissement invité à co-organiser (v39), et sa réponse. */
  collaboration?: CollaborationEnvoyee | null;
};

export type ReponseFormulaireEvenementPartenaire = {
  evenement: EvenementFormulairePartenaire | null;
  /** Un club ne publie que des événements sportifs (type 'sport'). */
  est_club: boolean;
  type_compte: string;
  /** Seul un BDE choisit le type de ses événements ; les autres le tiennent de leur compte. */
  type_libre: boolean;
  type_evenement: string | null;
  /** Durée retenue pour un événement sans heure de fin. */
  duree_defaut_heures: number;
  sports: { code: string; libelle: string }[];
  formats: { code: string; libelle: string }[];
  lieu_defaut: string;
  styles_musique: { code: string; libelle: string }[];
  formules_sponsoring: FormulePartenaire[];
  flash_illimite: boolean;
  flash_par_mois: number | null;
  usage: UsageMoisPartenaire;
  /** Le prochain événement publié dépasse-t-il le quota du mois ? */
  supplement: { prochain: boolean; tarif: number };
};

export type FormulePartenaireAbonnement = {
  code: string;
  libelle: string;
  tarif: number;
  note: string;
  places_restantes: number | null;
  mois_essai: number;
  evenements_par_mois: number;
  /** Quota des trois premiers mois (fondateur) ; null sinon. */
  evenements_debut: number | null;
  flash_par_mois: number | null;
  mises_en_avant: number;
};

export type ClientPartenaireAbonnement = {
  offre: string;
  offre_libelle: string;
  mrr: number;
  statut: string;
  essai_jusquau: string | null;
};

export type ReponseAbonnementPartenaire = {
  client: ClientPartenaireAbonnement | null;
  formules: FormulePartenaireAbonnement[];
  est_club: boolean;
  type_compte: string;
  /** Un BDE n'a ni formule ni publication tant que l'administrateur ne l'a pas validé. */
  validation: { requise: boolean; statut: 'non_requise' | 'en_attente' | 'validee' | 'refusee'; valide: boolean; note: string | null };
  /** Une formule se change au plus une fois par mois. */
  changement: { possible: boolean; prochain: string | null };
  inclus: {
    evenements_par_mois: number;
    en_periode_offerte: boolean;
    evenements_apres_offre: number;
    flash_par_mois: number | null;
    mises_en_avant_offertes: number;
  };
  usage: UsageMoisPartenaire;
  achats: { evenement_supplementaire: number; sponsoring: (FormulePartenaire & { heures: number; notifications: number })[] };
};

/** Réponse d'une demande de code SMS. `code_dev` n'est rempli qu'en développement. */
export type ReponseCodeTelephone = { success: true; verification: boolean; telephone: string; code_dev?: string };

export type SuiviEvenementPartenaire = {
  evenement: {
    id: number; titre: string; type: string; date_heure: string; date_fin: string | null; lieu: string;
    statut: 'passe' | 'complet' | 'actif' | 'annule'; is_flash: boolean; flash_expiry: string | null; is_gratuit: boolean; publie_le: string;
  };
  chiffres: {
    quota: number; inscrits: number; presents: number; annules: number;
    places_restantes: number | null; taux_remplissage: number | null; taux_presence: number | null;
  };
  courbe: { jour: string; inscriptions: number; cumul: number }[];
  ecoles: { nom: string; nombre: number; pourcentage: number }[];
  /**
   * Les inscrits (hors annulés), sans leur e-mail, pour l'établissement propriétaire.
   * `telephone` : leur mobile (v43), null après `telephones_jusqu_au` ou s'ils n'en ont pas donné.
   */
  participants: { id: number; prenom: string; nom: string; ecole: string | null; promo: string | null; present: boolean; inscrit_le: string; telephone?: string | null; checkin_le?: string | null }[];
  /** Fin de la période où les numéros des inscrits restent visibles (30 jours après l'événement). */
  telephones_jusqu_au?: string;
  mise_en_avant: {
    active: boolean; en_cours: boolean; formule: string | null; libelle: string | null; offerte: boolean; jusqu_au: string | null;
    /** Quand elle a démarré (heure de Paris), null pour une mise en avant d'avant le suivi du début. */
    debut: string | null;
    /** Secondes restantes, calculées par le serveur : l'application décompte à partir de là. */
    restant_s: number | null; duree_s: number | null; ecoule_pct: number | null;
    notifications: { envoyer_le: string; envoyee: boolean }[]; notifications_incluses: number;
  };
  cout: { supplement: number; sponsoring: number; total: number };
};

/** `categorie` (v49) : photo du lieu ou page de la carte ; absente d'un ancien serveur, c'est le lieu. */
export type PhotoEtablissement = { id: number; url: string | null; legende: string | null; position: number; categorie?: 'lieu' | 'carte' };

export type ReponsePhotosPartenaire = {
  max: number; photos: PhotoEtablissement[];
  /** Pages de carte au plus, et si ce lieu peut en avoir une (resto, bar), v49. */
  max_carte?: number; carte_possible?: boolean;
};

