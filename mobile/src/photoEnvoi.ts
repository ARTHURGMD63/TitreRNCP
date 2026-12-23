/**
 * Une photo prête à partir au serveur.
 *
 * Réduite d'abord : le serveur refuse tout fichier de plus de 2 Mo
 * (includes/uploads.php) puis redimensionne lui-même. Une photo de 12 Mpx
 * tirée de la galerie, même compressée par le sélecteur, pesait 2,5 à 4 Mo et
 * revenait en « Image trop lourde ». Elle est donc réduite sur le téléphone,
 * à la taille que le serveur garderait de toute façon.
 *
 * Jointe ensuite comme un vrai fichier. Depuis Expo 52, `fetch` est celui
 * d'Expo (expo/fetch), qui ne sait pas lire la forme propre à React Native
 * `{ uri, name, type }` : l'envoi échouait dans le téléphone, avant même de
 * partir, et l'écran disait « Erreur réseau » (essai sur iPhone du
 * 2026-12-08, aucune requête arrivée sur le serveur). Le fichier
 * d'expo-file-system, lui, est lu octet par octet par expo/fetch.
 */
import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';

/** Réduit l'image (grand côté ≤ `cote`) et rend l'adresse du JPEG obtenu. */
async function reduire(asset: ImagePickerAsset, cote: number): Promise<string> {
  try {
    const contexte = ImageManipulator.manipulate(asset.uri);
    // Seul le grand côté est fixé : le rapport d'aspect est conservé.
    if (asset.width >= asset.height && asset.width > cote) contexte.resize({ width: cote });
    else if (asset.height > asset.width && asset.height > cote) contexte.resize({ height: cote });
    const image = await contexte.renderAsync();
    const sortie = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return sortie.uri;
  } catch {
    // Module indisponible (build ancienne) : l'original part, le serveur dira
    // s'il est trop lourd.
    return asset.uri;
  }
}

/** Avatar : 800 px suffisent (le serveur le ramène à 400). */
export const COTE_AVATAR = 800;

/** Joint la photo au formulaire sous le nom de champ `champ`. */
export async function joindrePhoto(formulaire: FormData, champ: string, asset: ImagePickerAsset, cote: number): Promise<void> {
  const uri = await reduire(asset, cote);
  const nom = `${(asset.fileName ?? 'photo').replace(/\.[^.]+$/, '')}.jpg`;

  if (Platform.OS === 'web') {
    // Navigateur : l'adresse est un blob: ou data:, le fetch du navigateur
    // attend un Blob.
    const blob = await (await fetch(uri)).blob();
    formulaire.append(champ, blob, nom);
    return;
  }

  const { File } = await import('expo-file-system');
  formulaire.append(champ, new File(uri) as unknown as Blob, nom);
}
