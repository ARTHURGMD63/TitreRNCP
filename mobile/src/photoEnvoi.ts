/**
 * Une photo prête à partir au serveur. Celui-ci refuse tout fichier de plus
 * de 2 Mo (includes/uploads.php) puis redimensionne lui-même : une photo de
 * 12 Mpx tirée de la galerie, même compressée par le sélecteur, pesait 2,5 à
 * 4 Mo et revenait en « Image trop lourde ». Elle est donc réduite sur le
 * téléphone, à la taille que le serveur garderait de toute façon.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';

export type PhotoEnvoi = { uri: string; name: string; type: string };

export async function preparerPhoto(asset: ImagePickerAsset, cote: number): Promise<PhotoEnvoi> {
  const nom = (asset.fileName ?? 'photo').replace(/\.[^.]+$/, '');
  try {
    const contexte = ImageManipulator.manipulate(asset.uri);
    // Seul le grand côté est fixé : le rapport d'aspect est conservé.
    if (asset.width >= asset.height && asset.width > cote) contexte.resize({ width: cote });
    else if (asset.height > asset.width && asset.height > cote) contexte.resize({ height: cote });
    const image = await contexte.renderAsync();
    const sortie = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return { uri: sortie.uri, name: `${nom}.jpg`, type: 'image/jpeg' };
  } catch {
    // Module indisponible (web, build ancienne) : l'original part, le
    // serveur dira s'il est trop lourd.
    return { uri: asset.uri, name: asset.fileName ?? 'photo.jpg', type: asset.mimeType ?? 'image/jpeg' };
  }
}
