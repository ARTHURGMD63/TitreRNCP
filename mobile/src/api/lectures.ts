/** Lectures de l'application et formulaires propres à api/v1/. */

import type {
  CategoriePush,
  CompteBdeAdmin,
  Creneau,
  CreneauDetail,
  EtablissementAnnuaire,
  Etudiant,
  EvenementCultureDetail,
  EvenementDetail,
  EvenementDuLieu,
  FicheEtablissement,
  NiveauSport,
  Notification,
  OptionFiltre,
  PhotoEvenement,
  Profil,
  ReponseAbonnements,
  ReponseAvis,
  ReponseBlocages,
  ReponseClassement,
  ReponseConnexion,
  ReponseCulture,
  ReponseCultureAdmin,
  ReponseEvenements,
  ReponseInscrits,
  ReponseMoi,
  ReponsePersonnes,
  ReponsePhotosEvenement,
  ReponseSport,
  ReponseTerrainsClub,
  ReponseWallet,
  Squad,
} from './types';
import type {
  ErreurJournal,
  FiltreErreurs,
  ReponseEtudiantsAdmin,
  ReponseEvenementsAdmin,
  ReponseFinancesAdmin,
  ReponseModeration,
  ReponseSuiviAdmin,
} from './typesAdmin';
import type {
  EtablissementInvitable,
  EvenementPartenaire,
  InvitationCollaboration,
  PersonneScannee,
  PhotoEtablissement,
  ReponseAbonnementPartenaire,
  ReponseCheckinsPartenaire,
  ReponseCodeTelephone,
  ReponseDashboardPartenaire,
  ReponseFormulaireEvenementPartenaire,
  ReponsePhotosPartenaire,
  SuiviEvenementPartenaire,
  UsageMoisPartenaire,
} from './typesPartenaire';
import type { PageLegale } from '../legal';
import { appelApi } from './client';
import type { Ok } from './ecritures';

export const api = {
  connexion: (email: string, motDePasse: string, appareil?: string, codeTotp?: string) =>
    appelApi<ReponseConnexion>('login.php', { methode: 'POST', corps: { email, password: motDePasse, appareil, code_totp: codeTotp } }),
  inscription: (corps: Record<string, unknown>) =>
    appelApi<ReponseConnexion>('inscription.php', { methode: 'POST', corps }),
  /** Demande un code par e-mail. `code_dev` n'est rempli qu'en local, où rien ne part. */
  motDePasseOublie: (email: string) =>
    appelApi<{ success: true; code_dev: string | null }>('mot_de_passe_oublie.php', { methode: 'POST', corps: { email } }),
  /** Choisit un nouveau mot de passe avec le code reçu. Déconnecte tous les appareils. */
  reinitialiserMotDePasse: (email: string, code: string, motDePasse: string) =>
    appelApi<{ success: true }>('mot_de_passe_reinitialiser.php', { methode: 'POST', corps: { email, code, mot_de_passe: motDePasse } }),
  /**
   * Supprime le compte (étudiant) ou en fait la demande (partenaire).
   * `supprime` : le compte n'existe plus ; `demande` : transmise à l'équipe.
   */
  /** Toutes les données du compte, en JSON (RGPD, droits d'accès et de portabilité). */
  mesDonnees: (jeton: string) =>
    appelApi<{ success: true; donnees: Record<string, unknown> }>('mes_donnees.php', { jeton }),
  supprimerCompte: (jeton: string, motDePasse: string) =>
    appelApi<{ success: true; supprime: boolean; demande?: boolean }>('supprimer_compte.php', { methode: 'POST', jeton, corps: { mot_de_passe: motDePasse } }),
  /** Change le mot de passe ; les autres appareils sont déconnectés. */
  changerMotDePasse: (jeton: string, motDePasse: string, nouveau: string) =>
    appelApi<{ success: true }>('compte.php', { methode: 'POST', jeton, corps: { action: 'mot_de_passe', mot_de_passe: motDePasse, nouveau } }),
  /** Premier temps : un code part vers la nouvelle adresse. `code_dev` n'est rempli qu'en local. */
  changerEmail: (jeton: string, motDePasse: string, email: string) =>
    appelApi<{ success: true; envoye: true; email: string; code_dev?: string }>('compte.php', { methode: 'POST', jeton, corps: { action: 'email', mot_de_passe: motDePasse, email } }),
  /** Second temps : le code est juste, l'adresse change et l'ancienne en est avertie. */
  confirmerEmail: (jeton: string, motDePasse: string, code: string) =>
    appelApi<{ success: true; email: string }>('compte.php', { methode: 'POST', jeton, corps: { action: 'email_confirmer', mot_de_passe: motDePasse, code } }),
  /**
   * Code SMS de l'inscription, avant la création du compte. `verification` faux :
   * l'envoi de SMS n'est pas configuré, l'inscription se fait sans code.
   */
  codeTelephone: (telephone: string) =>
    appelApi<ReponseCodeTelephone>('telephone_code.php', { methode: 'POST', corps: { telephone } }),
  /** Mon compte, premier temps : un code part vers le numéro (ou il est enregistré tel quel sans SMS configuré). */
  changerTelephone: (jeton: string, motDePasse: string, telephone: string) =>
    appelApi<ReponseCodeTelephone>('compte.php', { methode: 'POST', jeton, corps: { action: 'telephone', mot_de_passe: motDePasse, telephone } }),
  /** Mon compte, second temps : le code est juste, le numéro est enregistré. */
  confirmerTelephone: (jeton: string, motDePasse: string, telephone: string, code: string) =>
    appelApi<{ success: true; telephone: string }>('compte.php', { methode: 'POST', jeton, corps: { action: 'telephone_confirmer', mot_de_passe: motDePasse, telephone, code } }),
  /** Un texte légal, sans jeton : on le lit avant de créer un compte. */
  legal: (slug: string) => appelApi<{ success: true; page: PageLegale }>('legal.php', { params: { page: slug } }),
  deconnexion: (jeton: string) => appelApi<{ success: true }>('logout.php', { methode: 'POST', jeton }),
  /** Les catégories de notification de ce compte et ce qui est activé. */
  pushReglages: (jeton: string) => appelApi<{ categories: CategoriePush[] }>('push.php', { jeton }),
  pushEnregistrer: (jeton: string, jetonExpo: string, plateforme: 'ios' | 'android', appareil?: string) =>
    appelApi<{ success: true }>('push.php', { methode: 'POST', jeton, corps: { action: 'enregistrer', jeton: jetonExpo, plateforme, appareil } }),
  pushRetirer: (jeton: string, jetonExpo: string) =>
    appelApi<{ success: true }>('push.php', { methode: 'POST', jeton, corps: { action: 'retirer', jeton: jetonExpo } }),
  pushPreference: (jeton: string, categorie: string, actif: boolean) =>
    appelApi<{ categories: CategoriePush[] }>('push.php', { methode: 'POST', jeton, corps: { action: 'preference', categorie, actif } }),
  moi: (jeton: string) => appelApi<{ utilisateur: Profil }>('me.php', { jeton }),

  /** `tranche: 1` : la page seule, à coller à la suite (sinon la liste cumulée). */
  /** `type: 'sport'` (et `discipline`) : les événements de club, pour l'espace Clubs de Sport. */
  evenements: (jeton: string, params?: { type?: string; musique?: string; ambiance?: string; discipline?: string; statut?: string; tri?: 'date'; q?: string; pe?: number; tranche?: 1 }) =>
    appelApi<ReponseEvenements>('evenements.php', { jeton, params }),
  etablissement: (jeton: string, id: number) =>
    appelApi<{ etablissement: FicheEtablissement; evenements: EvenementDuLieu[] }>('etablissement.php', { jeton, params: { id } }),
  etablissements: (jeton: string, params: { q?: string; suivis?: 1; p?: number; tranche?: 1 }) =>
    appelApi<{ etablissements: EtablissementAnnuaire[]; pagination: { page: number; a_suivre: boolean } }>('etablissements.php', { jeton, params }),
  /** Qui est inscrit (seulement les personnes visibles) ; `culture` pour l'espace Culture. */
  inscrits: (jeton: string, id: number, source: 'soiree' | 'culture' = 'soiree') =>
    appelApi<ReponseInscrits>('evenement_inscrits.php', { jeton, params: { id, source: source === 'culture' ? 'culture' : undefined } }),
  evenement: (jeton: string, id: number) => appelApi<{ evenement: EvenementDetail }>('evenement.php', { jeton, params: { id } }),
  notifications: (jeton: string) => appelApi<{ a_traiter: number; items: Notification[] }>('notifications.php', { jeton }),
  marquerLues: (jeton: string) => appelApi<{ success: boolean }>('notifications.php', { methode: 'POST', jeton }),
  personnes: (jeton: string, params: { q?: string; ecole?: string; interest?: string; p?: number; tranche?: 1 }) =>
    appelApi<ReponsePersonnes>('personnes.php', { jeton, params }),
  etudiant: (jeton: string, id: number) => appelApi<{ etudiant: Etudiant }>('etudiant.php', { jeton, params: { id } }),
  wallet: (jeton: string, page?: number) => appelApi<ReponseWallet>('wallet.php', { jeton, params: { h: page } }),
  squads: (jeton: string) => appelApi<{ squads: Squad[] }>('squads.php', { jeton }),
  squadMembres: (jeton: string, id: number) =>
    appelApi<{ my_id: number; membres: { id: number; prenom: string; nom: string; ecole: string | null }[] }>('squad_membres.php', { jeton, params: { id } }),
  pageMoi: (jeton: string) => appelApi<ReponseMoi>('moi.php', { jeton }),
  enregistrerProfil: (jeton: string, formulaire: FormData) =>
    appelApi<{ message: string | null; erreur_photo: string | null; utilisateur: Profil }>('profil.php', { methode: 'POST', formulaire, jeton }),
  classement: (jeton: string, portee: string) => appelApi<ReponseClassement>('classement.php', { jeton, params: { portee } }),
  abonnements: (jeton: string, params: { type: string; q?: string; p?: number; tranche?: 1 }) =>
    appelApi<ReponseAbonnements>('abonnements.php', { jeton, params }),
  blocages: (jeton: string) => appelApi<ReponseBlocages>('blocages.php', { jeton }),
  avis: (jeton: string, eventId: number) => appelApi<ReponseAvis>('avis.php', { jeton, params: { event_id: eventId } }),
  envoyerAvis: (jeton: string, eventId: number, note: number, commentaire: string) =>
    appelApi<{ message: string }>('avis.php', { methode: 'POST', jeton, corps: { event_id: eventId, note, commentaire } }),
  photosEvenement: (jeton: string, evenementId: number, p = 1) =>
    appelApi<ReponsePhotosEvenement>('evenement_photos.php', { jeton, params: { id: evenementId, p } }),
  partenaireDashboard: (jeton: string) => appelApi<{ success: true } & ReponseDashboardPartenaire>('partenaire_dashboard.php', { jeton }),
  partenaireEvenements: (jeton: string) => appelApi<{ evenements: EvenementPartenaire[]; usage: UsageMoisPartenaire }>('partenaire_evenements.php', { jeton }),
  partenaireSuiviEvenement: (jeton: string, id: number) =>
    appelApi<{ success: true } & SuiviEvenementPartenaire>('partenaire_evenement_suivi.php', { jeton, params: { id } }),
  partenaireSupprimerEvenement: (jeton: string, id: number) =>
    appelApi<Ok>('partenaire_evenements.php', { methode: 'POST', jeton, corps: { action: 'supprimer', id } }),
  /** Annule un événement qui a des inscrits : pass annulés, inscrits prévenus. */
  partenaireAnnulerEvenement: (jeton: string, id: number, motif?: string) =>
    appelApi<{ success: true; message: string; pass_annules: number }>('partenaire_evenements.php', { methode: 'POST', jeton, corps: { action: 'annuler', id, motif } }),
  partenaireFormulaireEvenement: (jeton: string, id?: number) =>
    appelApi<{ success: true } & ReponseFormulaireEvenementPartenaire>('partenaire_evenement.php', { jeton, params: { id } }),
  partenaireEnregistrerEvenement: (jeton: string, corps: Record<string, unknown>) =>
    appelApi<Ok & { id: number }>('partenaire_evenement.php', { methode: 'POST', jeton, corps }),
  partenaireRechercherCollaborateurs: (jeton: string, q: string) =>
    appelApi<{ etablissements: EtablissementInvitable[] }>('partenaire_collaborations.php', { jeton, params: { q } }),
  partenaireInvitationsCollaboration: (jeton: string) =>
    appelApi<{ invitations: InvitationCollaboration[] }>('partenaire_collaborations.php', { jeton, params: { invitations: 1 } }),
  partenaireRepondreCollaboration: (jeton: string, id: number, action: 'accepter' | 'refuser' | 'quitter') =>
    appelApi<Ok>('partenaire_collaborations.php', { methode: 'POST', jeton, corps: { action, id } }),
  partenaireScan: (jeton: string, corps: { qr_code?: string; inscription_id?: number; event_id: number }) =>
    appelApi<Ok & { personne: PersonneScannee; age_minimum?: number; checkin_le?: string }>(
      'partenaire_scan.php', { methode: 'POST', jeton, corps }
    ),
  /** Les entrées d'un événement de l'établissement : compteurs et personnes validées. */
  partenaireCheckins: (jeton: string, evenementId: number) =>
    appelApi<{ success: true } & ReponseCheckinsPartenaire>('partenaire_checkins.php', { jeton, params: { evenement_id: evenementId } }),
  partenaireInvites: (jeton: string, evenementId: number, q?: string) =>
    appelApi<{ success: true; invites: { inscription_id: number; prenom: string; nom: string; ecole: string | null; promo: string | null; photo_url: string | null }[] }>(
      'partenaire_invites.php', { jeton, params: { evenement_id: evenementId, q } }
    ),
  adminModeration: (jeton: string, statut: 'nouveau' | 'traite' = 'nouveau') =>
    appelApi<{ success: true } & ReponseModeration>('admin_moderation.php', { jeton, params: { statut } }),
  adminTraiterSignalement: (jeton: string, id: number) =>
    appelApi<Ok>('admin_moderation.php', { methode: 'POST', jeton, corps: { action: 'traiter', id } }),
  adminEtudiants: (jeton: string, params: { q?: string; ecole?: string; etat?: string; p?: number }) =>
    appelApi<{ success: true } & ReponseEtudiantsAdmin>('admin_utilisateurs.php', { jeton, params }),
  adminEvenements: (jeton: string, params: { etablissement?: number; periode?: string; type?: string }) =>
    appelApi<{ success: true } & ReponseEvenementsAdmin>('admin_evenements.php', { jeton, params }),
  adminFinances: (jeton: string) =>
    appelApi<{ success: true } & ReponseFinancesAdmin>('admin_finances.php', { jeton }),
  adminSuivi: (jeton: string) =>
    appelApi<{ success: true } & ReponseSuiviAdmin>('admin_suivi.php', { jeton }),
  adminErreurs: (jeton: string, filtre: FiltreErreurs = 'ouvertes') =>
    appelApi<{ success: true; filtre: FiltreErreurs; erreurs: ErreurJournal[] }>('admin_erreurs.php', { jeton, params: { filtre } }),
  adminErreurAction: (jeton: string, corps: { action: 'resoudre' | 'rouvrir'; id: number } | { action: 'resoudre_tout'; source?: 'serveur' | 'app' }) =>
    appelApi<Ok & { resolues?: number }>('admin_erreurs.php', { methode: 'POST', jeton, corps }),
  partenaireProfil: (jeton: string) =>
    appelApi<{ success: true; compte: { prenom: string; nom: string; email: string }; etablissement: { nom: string; type: string; type_modifiable: boolean; verification: string; ville: string; adresse: string; ambiance?: string | null; description?: string; horaires?: string; latitude: number | null; longitude: number | null }; themes_bar?: OptionFiltre[]; types_resto?: OptionFiltre[] }>(
      'partenaire_profil.php', { jeton }
    ),
  partenaireEnregistrerProfil: (jeton: string, corps: { nom: string; type: string; ville: string; adresse: string; ambiance?: string; description?: string; horaires?: string; latitude?: number; longitude?: number }) =>
    appelApi<Ok>('partenaire_profil.php', { methode: 'POST', jeton, corps }),
  partenaireAbonnement: (jeton: string) =>
    appelApi<{ success: true } & ReponseAbonnementPartenaire>('partenaire_abonnement.php', { jeton }),
  partenairePhotos: (jeton: string) =>
    appelApi<{ success: true } & ReponsePhotosPartenaire>('partenaire_photos.php', { jeton }),
  partenaireAjouterPhoto: (jeton: string, formulaire: FormData) =>
    appelApi<{ success: true; photo: PhotoEtablissement }>('partenaire_photos.php', { methode: 'POST', formulaire, jeton }),
  partenaireSupprimerPhoto: (jeton: string, photoId: number) =>
    appelApi<Ok>('partenaire_photo_supprimer.php', { methode: 'POST', jeton, corps: { photo_id: photoId } }),
  partenaireDefinirCouverture: (jeton: string, photoId: number) =>
    appelApi<Ok>('partenaire_photo_couverture.php', { methode: 'POST', jeton, corps: { photo_id: photoId } }),
  publierPhotoEvenement: (jeton: string, formulaire: FormData) =>
    appelApi<{ photo: PhotoEvenement; remplace: boolean }>('evenement_photos.php', { methode: 'POST', formulaire, jeton }),
  supprimerPhotoEvenement: (jeton: string, photoId: number) =>
    appelApi<Ok>('evenement_photo_supprimer.php', { methode: 'POST', jeton, corps: { photo_id: photoId } }),
  signalerPhotoEvenement: (jeton: string, corps: { photo_id: number; motif: string; details?: string }) =>
    appelApi<Ok>('evenement_photo_signaler.php', { methode: 'POST', jeton, corps }),

  // ─── Sport ────────────────────────────────────────────────────────────────
  /** `autour` : ne garder que les clubs à moins de `rayon` km du point (parties, terrains, événements de club). */
  sport: (jeton: string, sport?: string, autour?: { lat: number; lng: number; rayon: number }) =>
    appelApi<{ success: true } & ReponseSport>('sport.php', { jeton, params: { sport, ...(autour ?? {}) } }),
  creneau: (jeton: string, id: number) => appelApi<{ creneau: CreneauDetail }>('sport_creneau.php', { jeton, params: { id } }),
  reserverCreneau: (jeton: string, id: number, choix: { amis: number[]; ouvert: boolean; niveau: NiveauSport }) =>
    appelApi<Ok & { creneau: CreneauDetail }>('sport_creneau.php', { methode: 'POST', jeton, corps: { action: 'reserver', id, ...choix } }),
  rejoindreCreneau: (jeton: string, id: number) =>
    appelApi<Ok & { creneau: CreneauDetail }>('sport_creneau.php', { methode: 'POST', jeton, corps: { action: 'rejoindre', id } }),
  quitterCreneau: (jeton: string, id: number) =>
    appelApi<Ok & { creneau: CreneauDetail }>('sport_creneau.php', { methode: 'POST', jeton, corps: { action: 'quitter', id } }),
  modifierPartie: (jeton: string, id: number, ouvert: boolean, niveau: NiveauSport) =>
    appelApi<Ok & { creneau: CreneauDetail }>('sport_creneau.php', { methode: 'POST', jeton, corps: { action: 'modifier', id, ouvert, niveau } }),
  /** Événement d'étudiant : gratuit, visible de ses abonnés (public pour une association). */
  creerEvenementSport: (jeton: string, corps: { titre: string; type: string; niveau: string; date_heure: string; quota: number; lieu: string; description: string; cree_par_association: boolean }) =>
    appelApi<Ok & { id: number }>('sport_squad.php', { methode: 'POST', jeton, corps }),

  // ─── Club ─────────────────────────────────────────────────────────────────
  clubTerrains: (jeton: string) => appelApi<{ success: true } & ReponseTerrainsClub>('club_terrains.php', { jeton }),
  clubEnregistrerTerrain: (jeton: string, terrain: { id?: number; nom: string; sport: string; joueurs: number; duree_min: number; prix: number; actif: boolean }) =>
    appelApi<Ok & ReponseTerrainsClub>('club_terrains.php', { methode: 'POST', jeton, corps: { action: 'enregistrer', ...terrain } }),
  clubSupprimerTerrain: (jeton: string, id: number) =>
    appelApi<Ok & ReponseTerrainsClub>('club_terrains.php', { methode: 'POST', jeton, corps: { action: 'supprimer', id } }),
  clubCreneaux: (jeton: string, du: string, jours = 7) =>
    appelApi<{ success: true; du: string; jours: number; creneaux: Creneau[] }>('club_creneaux.php', { jeton, params: { du, jours } }),
  clubPublierCreneaux: (jeton: string, terrainId: number, debuts: string[]) =>
    appelApi<Ok & { crees: number; ignores: number }>('club_creneaux.php', { methode: 'POST', jeton, corps: { action: 'publier', terrain_id: terrainId, debuts } }),
  clubSupprimerCreneau: (jeton: string, id: number) =>
    appelApi<Ok>('club_creneaux.php', { methode: 'POST', jeton, corps: { action: 'supprimer', id } }),
  // ── Espace Culture ──
  culture: (jeton: string, params?: { categorie?: string; q?: string; pe?: number; tranche?: 1 }) =>
    appelApi<ReponseCulture>('culture.php', { jeton, params }),
  cultureEvenement: (jeton: string, id: number) =>
    appelApi<{ evenement: EvenementCultureDetail }>('culture_evenement.php', { jeton, params: { id } }),
  /** S'inscrire, ou se désinscrire avec annuler = true. Un refus (complet, terminé) arrive en ErreurApi 409. */
  cultureInscription: (jeton: string, evenementId: number, annuler = false) =>
    appelApi<Ok & { inscrit: boolean; inscrits: number }>('culture_inscription.php', {
      methode: 'POST', jeton, corps: { evenement_id: evenementId, action: annuler ? 'annuler' : 'inscrire' },
    }),
  adminBdeListe: (jeton: string) =>
    appelApi<{ success: true; en_attente: number; comptes: CompteBdeAdmin[] }>('admin_bde.php', { jeton }),
  adminBde: (jeton: string, corps: { action: 'valider' | 'refuser' | 'remettre'; id: number; note?: string }) =>
    appelApi<Ok>('admin_bde.php', { methode: 'POST', jeton, corps }),
  adminCulture: (jeton: string) => appelApi<{ success: true } & ReponseCultureAdmin>('admin_culture.php', { jeton }),
  /** Un FormData quand une nouvelle image part avec les champs, sinon du JSON. */
  adminEnregistrerCulture: (jeton: string, champs: Record<string, unknown> | FormData) =>
    appelApi<Ok & { id: number }>('admin_culture.php', champs instanceof FormData
      ? { methode: 'POST', jeton, formulaire: champs }
      : { methode: 'POST', jeton, corps: { ...champs, action: 'enregistrer' } }),
  adminSupprimerCulture: (jeton: string, id: number) =>
    appelApi<Ok>('admin_culture.php', { methode: 'POST', jeton, corps: { action: 'supprimer', id } }),
};
