/** Formes renvoyées par l'API : comptes, événements, pass, sport, social. */

export type EtatSuivi = 'none' | 'pending' | 'accepted';

export type Personne = {
  id: number;
  prenom: string;
  nom: string;
  ecole?: string | null;
  promo?: string | null;
  photo_url: string | null;
};

export type Profil = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  ecole: string | null;
  promo: string | null;
  ville: string | null;
  type: 'etudiant' | 'partenaire' | 'admin';
  photo_url: string | null;
  interets: string[];
  compte_prive: boolean;
  /** Mobile au format international (v43) ; null si le compte n'en a pas. Absent d'un ancien serveur. */
  telephone?: string | null;
  /** Association vérifiée par un administrateur (v45) : seule elle publie un squad visible de tous. */
  association_verifiee?: boolean;
};

/** Un établissement qui co-organise un événement (v39), une fois l'invitation acceptée. */
export type Collaborateur = { id: number; nom: string; type: string };

export type Evenement = {
  id: number;
  titre: string;
  description: string;
  type: string;
  style_musique: string | null;
  /** Événement d'un club (type 'sport') : discipline et format. */
  sport?: string | null;
  format?: string | null;
  date_heure: string;
  date_fin?: string | null;
  /** Fil seulement : la fin retenue par le serveur (date_fin, sinon la fenêtre par défaut). */
  fin_effective?: string;
  /** Fin des inscriptions : la clôture de l'établissement, sinon le début. */
  inscriptions_jusqu_au?: string;
  /** Vrai quand l'établissement a fermé les inscriptions avant le début. */
  cloture_anticipee?: boolean;
  /** Peut-on encore s'inscrire ? (fiche, et fil depuis l'audit de décembre 2026) */
  inscriptions_ouvertes?: boolean;
  /** Âge minimum fixé par l'établissement (v44) ; absent d'un ancien serveur : 18. */
  age_minimum?: number;
  /** L'étudiant aura-t-il cet âge le jour de l'événement ? (fiche et fil) */
  age_autorise?: boolean;
  lieu: string;
  etablissement: { id: number; nom: string; type: string; ville: string; note: number | null; nb_avis: number; suivi: boolean; latitude: number | null; longitude: number | null;
    /** Photo de couverture du lieu ; absente d'un ancien serveur. */
    couverture?: string | null;
    /** Thème du bar ou cuisine du resto (v48), fil seulement. */
    ambiance?: string | null };
  places: { quota: number; inscrits: number; restantes: number | null; complet: boolean };
  reduction: number | null;
  prix_normal: number | null;
  is_gratuit: boolean;
  is_flash: boolean;
  flash_expiry: string | null;
  sponsorise: boolean;
  deja_inscrit: boolean;
  /** Annulé par l'établissement ou l'équipe (absent d'un serveur d'avant la v41). */
  annule?: boolean;
  annule_motif?: string | null;
  en_cours: boolean;
  /** `personnes` : les trois premiers amis, avec photo (absent d'un serveur plus ancien). */
  amis: { prenoms: string[]; nb: number; personnes?: { id: number; prenom: string; photo_url: string | null }[] };
  /** Les établissements qui co-organisent (absent d'un serveur d'avant la v39). */
  collaborateurs?: Collaborateur[];
  /** Les premiers inscrits visibles, sous la barre des inscrits (absent d'un serveur plus ancien). */
  inscrits_apercu?: ApercuInscrits;
};

/**
 * Les visages sous la barre des inscrits : les premières personnes que
 * l'étudiant a le droit de voir (compte public ou suivi), amis d'abord, et
 * leur nombre. Les autres inscrits ne sont que comptés.
 */
export type ApercuInscrits = { personnes: { id: number; prenom: string; photo_url: string | null }[]; visibles: number };

/** La liste ouverte en touchant les visages (evenement_inscrits.php). */
export type ReponseInscrits = {
  total: number;
  /** Inscrits au compte privé non suivis : comptés, jamais nommés. */
  masques: number;
  /** Inscrit soi-même : compté dans `total`, absent de la liste (2026-12-09). */
  moi?: boolean;
  personnes: (Personne & { moi: boolean; suivi: boolean })[];
};

/** Un établissement de l'annuaire (onglet Réseau, partie Établissements). */
export type EtablissementAnnuaire = {
  id: number; nom: string; type: string; ville: string;
  /** Libellé du thème ou de la cuisine (v48), null s'il n'est pas choisi. */
  ambiance: string | null;
  couverture: string | null; suivi: boolean; abonnes: number; a_venir: number;
};

/** Une photo de la fiche d'un lieu : photo du lieu ou page de sa carte (v49). */
export type PhotoLieu = { id: number; url: string; mini: string; legende: string | null };

/** La fiche publique d'un établissement (etablissement.php). */
export type FicheEtablissement = {
  id: number; nom: string; type: string; type_libelle: string;
  ambiance: string | null; description: string | null; horaires: string | null;
  adresse: string; ville: string; latitude: number | null; longitude: number | null;
  note: number | null; nb_avis: number; suivi: boolean; abonnes: number;
  /** Photos du lieu, la première est la couverture. */
  photos: PhotoLieu[];
  /** Pages de la carte (restaurant, bar), dans l'ordre ; vide sinon. */
  carte: PhotoLieu[];
  /** Codes des disciplines d'un club sportif (catalogue SPORTS). */
  sports: string[];
};

/** Un événement à venir, dans la fiche de son établissement. */
export type EvenementDuLieu = {
  id: number; titre: string; type: string; date_heure: string; en_cours: boolean;
  inscrits: number; complet: boolean; gratuit: boolean; prix: number; deja_inscrit: boolean;
};

/** Un filtre d'ambiance : thème de bar ou cuisine de resto (v48). */
export type OptionFiltre = { code: string; libelle: string };

export type EvenementDetail = Omit<Evenement, 'amis' | 'etablissement' | 'places'> & {
  etablissement: Omit<Evenement['etablissement'], 'suivi'> & { adresse: string };
  places: Evenement['places'] & { pourcentage: number | null };
  photos: { url: string; legende: string | null }[];
  amis: Personne[];
};

export type ReponseEvenements = {
  evenements: Evenement[];
  pagination: { page: number; a_suivre: boolean };
  filtres: {
    type: string; musique: string; styles_musique: OptionFiltre[];
    /** v48, absents d'un serveur plus ancien. */
    ambiance?: string; themes_bar?: OptionFiltre[]; types_resto?: OptionFiltre[];
  };
};

/** Un événement de l'espace Culture (api/v1/culture.php) : mis en avant par la ville. */
export type EvenementCulture = {
  id: number;
  titre: string;
  description: string;
  categorie: string;
  organisateur: string;
  lieu: string;
  ville: string;
  date_heure: string;
  date_fin: string | null;
  /** quota 0 : entrée libre, sans limite — restantes vaut alors null. */
  places: { quota: number; inscrits: number; restantes: number | null; complet: boolean };
  prix: number;
  is_gratuit: boolean;
  lien: string | null;
  mis_en_avant: boolean;
  en_cours: boolean;
  deja_inscrit: boolean;
  amis: { prenoms: string[]; nb: number };
  /** Les premiers inscrits visibles (absent d'un serveur plus ancien). */
  inscrits_apercu?: ApercuInscrits;
  /** L'image de l'événement, en miniature ; absente d'un serveur plus ancien. */
  couverture?: string | null;
};

/** `image` : la même image, entière, pour l'en-tête de la fiche. */
export type EvenementCultureDetail = EvenementCulture & { termine: boolean; amis_detail: Personne[]; image?: string | null };

export type CategorieCulture = { code: string; libelle: string };

export type ReponseCulture = {
  evenements: EvenementCulture[];
  pagination: { page: number; a_suivre: boolean };
  filtres: { categorie: string; categories: CategorieCulture[] };
};

export type EvenementCultureAdmin = Omit<EvenementCulture, 'amis' | 'deja_inscrit'> & { termine: boolean };

export type CompteBdeAdmin = {
  id: number;
  nom: string;
  ville: string;
  verification: 'en_attente' | 'validee' | 'refusee' | 'non_requise';
  note: string | null;
  verifie_le: string | null;
  verifie_par: string | null;
  inscrit_le: string;
  contact: { prenom: string; nom: string; email: string };
  formule: string | null;
  evenements: number;
};

export type ReponseCultureAdmin = { a_venir: EvenementCultureAdmin[]; termines: EvenementCultureAdmin[]; categories: CategorieCulture[] };

/** Ce que l'invitation sait viser : une soirée, une squad, un événement culturel. */
export type CibleInvitation = 'event' | 'squad' | 'culture';

/**
 * Ce que représente un pass : une soirée ou un événement de club (avec QR),
 * un événement Culture ou une partie de sport (sans QR). `id` n'est unique
 * qu'à l'intérieur d'un genre ; pour une partie, `evenement_id` est le créneau.
 */
export type GenrePass = 'soiree' | 'sport' | 'culture' | 'partie';

export type Pass = {
  /** Absent d'un serveur antérieur au 2026-11-16 : c'était alors une soirée. */
  genre?: GenrePass;
  id: number;
  evenement_id: number | null;
  titre: string;
  etablissement: string;
  lieu: string;
  date_heure: string | null;
  statut: string;
  reduction: number | null;
  prix_normal: number | null;
  /** Absent des pass Culture et des parties. */
  is_gratuit?: boolean;
  economie: number | null;
  evenement_supprime: boolean;
  etab_type: string | null;
  code_qr: string | null;
  /** Partie de sport : la discipline. */
  sport?: string;
  /** Le numéro du billet, relié au QR (« OS-000123-3FA2 », v44). */
  numero_billet?: string | null;
  date_fin?: string | null;
  age_minimum?: number | null;
  /** Adresse de l'établissement, pour le billet PDF. */
  adresse?: string | null;
};

export type SquadAgenda = { id: number; titre: string; type: string; niveau: string; date_heure: string; lieu: string; createur_prenom: string; est_createur?: boolean };

export type ReponseWallet = {
  economies: { mois: number; annee: number };
  pass_actifs: Pass[];
  historique: Pass[];
  squads: SquadAgenda[];
  pagination: { page: number; a_suivre: boolean };
};

export type Squad = {
  id: number;
  titre: string;
  description: string;
  type: string;
  niveau: string;
  date_heure: string;
  lieu: string;
  createur: { id: number; prenom: string; nom: string; photo_url: string | null };
  places: { quota: number; membres: number; restantes: number | null; complet: boolean };
  deja_membre: boolean;
  est_createur: boolean;
  je_suis_abonne_au_createur: boolean;
  cree_par_association: boolean;
  membres: { id: number; prenom: string; photo_url: string | null }[];
  /** 'abonnes' : visible des seuls abonnés du créateur (v28). */
  visibilite?: 'public' | 'abonnes';
};

// ─── Sport ──────────────────────────────────────────────────────────────────

export type NiveauSport = 'tous' | 'debutant' | 'inter' | 'avance';

export type JoueurCreneau = { id: number; prenom: string; nom: string; photo_url: string | null; invite_par: number | null };

/** Un créneau de terrain : libre, ou partie réservée (ouverte ou non). */
export type Creneau = {
  id: number;
  debut: string;
  fin: string;
  sport: string;
  terrain: { id: number; nom: string };
  club: { id: number; nom: string; ville: string; adresse: string };
  /** Prix du terrain pour le créneau, réglé au club. */
  prix: number;
  statut: 'libre' | 'reserve' | 'annule';
  ouvert: boolean;
  niveau: NiveauSport;
  places: { total: number; prises: number; restantes: number };
  organisateur: { id: number; prenom: string; nom: string; photo_url: string | null } | null;
  joueurs: JoueurCreneau[];
  je_joue: boolean;
  je_organise: boolean;
};

export type CreneauDetail = Creneau & { peut_reserver: boolean; peut_rejoindre: boolean; peut_quitter: boolean };

export type EvenementSport = {
  id: number;
  titre: string;
  sport: string;
  format: string;
  date_heure: string;
  date_fin: string | null;
  lieu: string;
  club: { id: number; nom: string; ville: string };
  places: { quota: number; inscrits: number; restantes: number | null; complet: boolean };
  prix_normal: number;
  reduction: number;
  is_gratuit: boolean;
  deja_inscrit: boolean;
};

export type ReponseSport = {
  sports: { code: string; libelle: string }[];
  parties: Creneau[];
  libres: Creneau[];
  mes_parties: Creneau[];
  evenements: EvenementSport[];
  squads: Squad[];
};

export type TerrainClub = {
  id: number;
  nom: string;
  sport: string;
  joueurs: number;
  duree_min: number;
  prix: number;
  actif: boolean;
  creneaux_libres: number;
  creneaux_reserves: number;
};

export type ReponseTerrainsClub = { terrains: TerrainClub[]; sports_club: string[]; sports: { code: string; libelle: string }[] };

/** Une catégorie de notification push (voir includes/push.php). */
export type CategoriePush = { code: string; libelle: string; detail: string; modifiable: boolean; actif: boolean };

export type Notification = {
  type: 'demande' | 'invitation' | 'ami' | 'lieu';
  ts: string;
  depuis: string;
  traiter: boolean;
  nouvelle: boolean;
  section: string;
  acteur?: Personne;
  invitation?: { id: number; cible_type: CibleInvitation; cible_nom: string | null; de: Personne };
  activite?: { cible_type: 'event' | 'squad'; cible_id: number; cible_nom: string; lieu: string; acteur: Personne };
  evenement?: { id: number; titre: string; lieu: string; date: string; promo?: boolean };
};

export type ProfilAnnuaire = Personne & { etat_suivi: EtatSuivi; interets_communs: string[]; squads_communs: number; score: number };

export type ReponsePersonnes = {
  profils: ProfilAnnuaire[];
  suggestions: ProfilAnnuaire[];
  filtres: {
    mes_interets: string[];
    ecoles: string[];
    catalogue: string[];
    interets_manquants: boolean;
    comme_moi: boolean;
    interet: string;
    ecole: string;
    q: string;
    valeur_comme_moi: string;
  };
  pagination: { page: number; a_suivre: boolean };
};

export type Etudiant = Personne & {
  interets: string[];
  nb_abonnes: number;
  nb_abonnements: number;
  etat_suivi: EtatSuivi;
  je_bloque: boolean;
  activite_visible: boolean;
  squads_communs: { titre: string; type: string }[];
  sorties: { titre: string; etablissement: string; date: string }[];
};

export type Badge = { code: string; nom: string; description: string; icon: string; couleur: string };

export type ReponseMoi = {
  moi: Profil & {
    depuis: string;
    nb_abonnes: number;
    nb_abonnements: number;
    nb_sorties: number;
    nb_squads: number;
    economies: number;
  };
  xp: {
    total: number;
    niveau: number;
    suivant: number;
    progres: number;
    stats: { events: number; squads: number; follows: number; avis: number };
    obtenus: Badge[];
    a_debloquer: Badge[];
  };
  choix: { ecoles: string[]; promos: string[]; interets: string[] };
};

export type LigneClassement = { id: number; prenom: string; nom: string; photo_url: string | null; rang: number; xp: number; moi: boolean };

export type ReponseClassement = {
  portee: 'amis' | 'ecole' | 'ville';
  portees: { code: 'amis' | 'ecole' | 'ville'; libelle: string }[];
  mon_xp: number;
  sans_ecole: boolean;
  sans_amis: boolean;
  lignes: LigneClassement[];
  moi: LigneClassement | null;
  devant: { prenom: string; ecart: number } | null;
};

export type ReponseAbonnements = {
  type: 'abonnes' | 'abonnements';
  nb_abonnes: number;
  nb_abonnements: number;
  personnes: (Personne & { etat_suivi: EtatSuivi })[];
  pagination: { page: number; a_suivre: boolean; restants: number };
};

/** Les personnes que j'ai bloquées (blocages.php), les plus récentes d'abord. */
export type ReponseBlocages = {
  personnes: (Personne & { bloque_le: string })[];
};

export type ReponseAvis = {
  evenement: { id: number; titre: string; etablissement: string; date: string };
  avis: { note: number; commentaire: string } | null;
};

export type ReponseConnexion = { token: string; expire_le: string; utilisateur: Profil };

export type PhotoEvenement = {
  id: number;
  url: string | null;
  legende: string | null;
  created_at: string;
  auteur: { id: number; prenom: string; photo_url: string | null };
  moi: boolean;
};

export type ReponsePhotosEvenement = {
  en_cours: boolean;
  peut_publier: boolean;
  reserve_participants: boolean;
  photos: PhotoEvenement[];
  /** Absents d'un serveur d'avant la pagination : tout arrivait d'un coup. */
  page?: number;
  a_suivre?: boolean;
};

