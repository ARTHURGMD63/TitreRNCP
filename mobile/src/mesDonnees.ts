/**
 * « Télécharger mes données » (RGPD, droits d'accès et de portabilité) :
 * l'export de mes_donnees.php, écrit dans un fichier JSON puis proposé au
 * partage (enregistrer dans Fichiers, envoyer par e-mail...).
 *
 * Le point d'API existait depuis l'audit (ETU-13) sans que l'application
 * l'appelle (relecture de lancement du 7 décembre 2026).
 */

import * as Sharing from 'expo-sharing';

import { api } from './api';

export class ErreurExport extends Error {}

export async function telechargerMesDonnees(jeton: string): Promise<void> {
  const rep = await api.mesDonnees(jeton);
  const contenu = JSON.stringify(rep.donnees, null, 2);

  const { File, Paths } = await import('expo-file-system');
  const fichier = new File(Paths.cache, 'outsee-mes-donnees.json');
  if (fichier.exists) fichier.delete();
  fichier.create();
  fichier.write(contenu);

  if (!(await Sharing.isAvailableAsync())) throw new ErreurExport('Le partage de fichiers n’est pas disponible sur ce téléphone.');
  await Sharing.shareAsync(fichier.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Mes données Outsee' });
}
