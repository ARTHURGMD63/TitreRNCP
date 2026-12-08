/** Formes renvoyées par l'API à l'espace administrateur. */

export type Signalement = {
  id: number;
  motif: string;
  details: string | null;
  created_at: string;
  total_cible: number;
  signale_par: string;
  personne: { id: number; prenom: string; nom: string; photo_url: string | null };
  traite_par: string | null;
  traite_le: string | null;
};

export type ReponseModeration = { nb_nouveaux: number; signalements: Signalement[] };

export type EtudiantAdmin = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  ecole: string | null;
  promo: string | null;
  photo_url: string | null;
  interets: string[];
  sorties: number;
  presences: number;
  squads: number;
  economies: number;
  derniere_activite: string | null;
  inscrit_le: string;
};

export type ReponseEtudiantsAdmin = {
  repere: { total: number; nouveaux_7j: number; actifs: number };
  filtres: { q: string; ecole: string; etat: string; ecoles_disponibles: string[] };
  pagination: { page: number; par_page: number; total: number; pages: number };
  etudiants: EtudiantAdmin[];
};

export type EvenementAdmin = {
  id: number;
  titre: string;
  type: string;
  date_heure: string;
  passe: boolean;
  etablissement: { nom: string; ville: string };
  quota: number;
  inscrits: number;
  presents: number | null;
  taux_presence: number | null;
  reduction: number | null;
  is_gratuit: boolean;
  is_flash: boolean;
  sponsorise_actif: boolean;
  annule?: boolean;
};

export type ReponseEvenementsAdmin = {
  repere: { total: number; a_venir: number; nouveaux_7j: number; taux_presence_global: number | null };
  filtres: { etablissement: number | null; periode: string; type: string; etablissements: { id: number; nom: string }[] };
  evenements: EvenementAdmin[];
};

export type MouvementFinance = {
  id: number;
  sens: 'recette' | 'depense';
  categorie: string;
  libelle: string;
  montant_ht: number;
  statut: 'regle' | 'prevu';
  date: string;
  client: string | null;
};

/** Un point d'une série quotidienne du suivi (jour 'Y-m-d'). */
export type PointJour = { jour: string; n: number };

/** Le suivi de l'application (api/v1/admin_suivi.php). Un volet nul : indisponible. */
export type ReponseSuiviAdmin = {
  genere_le: string;
  utilisateurs: {
    etudiants: number; etablissements: number; admins: number;
    nouveaux: { jour: number; semaine: number; mois: number; evolution: number | null };
    actifs: { jour: number; semaine: number; mois: number };
    serie_inscriptions: PointJour[];
    record_inscriptions: PointJour | null;
    heures_de_pointe: { heure: number; moyenne: number }[];
    pic_horaire: { heure: string; n: number } | null;
  } | null;
  evenements: {
    total: number; publies_mois: number; a_venir: number; annules_mois: number;
    pass_mois: number; entrees_mois: number; taux_presence_30j: number | null;
    serie_pass: PointJour[];
  } | null;
  abonnements: {
    actifs: number; nouveaux_mois: number; perdus_mois: number;
    mrr: number; mrr_engage: number; clients_payants: number;
    par_offre: { offre: string; libelle: string; nombre: number; essais: number; mrr: number }[];
  } | null;
  options: {
    mois: string; total_mois: number; total_precedent: number;
    detail: { nature: string; libelle: string; nombre: number; montant: number }[];
  } | null;
  revenus: {
    mrr: number; options_mois: number; recettes_mois: number; depenses_mois: number;
    resultat_mois: number; tresorerie: number;
    serie_6_mois: { mois: string; recettes: number; options: number }[];
  } | null;
  sante: {
    erreurs_ouvertes: number; erreurs_serveur: number; plantages_app: number;
    erreurs_vues_24h: number; erreurs_nouvelles_24h: number;
    push_en_echec_24h: number | null; push_en_attente: number | null;
    paiements_en_attente: number | null; signalements: number | null; bde_en_attente: number | null;
  } | null;
};

export type FiltreErreurs = 'ouvertes' | 'serveur' | 'app' | 'resolues';

/** Une erreur du journal (api/v1/admin_erreurs.php), regroupée par empreinte. */
export type ErreurJournal = {
  id: number;
  source: 'serveur' | 'app';
  message: string;
  detail: string | null;
  contexte: Record<string, unknown> | null;
  occurrences: number;
  premiere_le: string;
  derniere_le: string;
  resolu_le: string | null;
};

export type ReponseFinancesAdmin = {
  tresorerie: { solde: number; plancher: number; sous_le_plancher: boolean; autonomie_mois: number | null };
  mrr: { facture: number; engage: number; clients_payants: number };
  mois_courant: { recettes: number; depenses: number; resultat: number; prevu_recettes: number; prevu_depenses: number };
  mouvements: MouvementFinance[];
};

