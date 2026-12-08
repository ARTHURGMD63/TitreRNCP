/** Écritures partagées avec le site (api/), qui portent la logique métier. */

import type {
  CibleInvitation,
  EtatSuivi,
} from './types';
import { action } from './client';

export type Ok = { success: true; message?: string };

export const actions = {
  inscrire: (jeton: string, evenementId: number) =>
    action<Ok & { inscrits?: number }>('inscrire.php', jeton, { evenement_id: evenementId }),
  annulerPass: (jeton: string, inscriptionId: number) => action<Ok>('annuler_pass.php', jeton, { inscription_id: inscriptionId }),
  rejoindreSquad: (jeton: string, squadId: number) => action<Ok & { membres?: number }>('rejoindre_squad.php', jeton, { squad_id: squadId }),
  quitterSquad: (jeton: string, squadId: number) => action<Ok>('quitter_squad.php', jeton, { squad_id: squadId }),
  supprimerSquad: (jeton: string, squadId: number) => action<Ok>('delete_squad.php', jeton, { squad_id: squadId }),
  retirerMembre: (jeton: string, squadId: number, membreId: number) =>
    action<Ok>('remove_squad_member.php', jeton, { squad_id: squadId, member_id: membreId }),
  /** follow / unfollow / accept / decline, sur un étudiant ou un établissement. */
  suivi: (jeton: string, act: 'follow' | 'unfollow' | 'accept' | 'decline', type: 'user' | 'etablissement', cible: number) =>
    // etat est null pour accept/decline : l'action porte sur la demande d'un
    // tiers, pas sur « mon » état de suivi envers cible (voir api/follow.php).
    action<Ok & { etat: EtatSuivi | null; count: number }>('follow.php', jeton, { action: act, type, target_id: cible }),
  inviter: (jeton: string, destinataire: number, type: CibleInvitation, cible: number) =>
    action<Ok>('inviter.php', jeton, { action: 'send', to_user_id: destinataire, type, target_id: cible }),
  repondreInvitation: (jeton: string, invitationId: number, accepter: boolean) =>
    action<Ok>('inviter.php', jeton, { action: accepter ? 'accept' : 'decline', invite_id: invitationId }),
  moderation: (jeton: string, corps: { action: 'report' | 'block' | 'unblock'; target_id: number; motif?: string; details?: string }) =>
    action<Ok>('moderation.php', jeton, corps),
  /** Réservé à l'administrateur — voir apiAdmin() côté serveur. */
  adminSupprimerUtilisateur: (jeton: string, userId: number) =>
    action<Ok>('admin_supprimer_utilisateur.php', jeton, { user_id: userId }),
  adminSupprimerEvenement: (jeton: string, evenementId: number) =>
    action<Ok>('admin_supprimer_evenement.php', jeton, { evenement_id: evenementId }),
  adminAnnulerEvenement: (jeton: string, evenementId: number) =>
    action<Ok & { message?: string }>('admin_annuler_evenement.php', jeton, { evenement_id: evenementId }),
};
