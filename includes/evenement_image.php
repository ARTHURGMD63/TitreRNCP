<?php
/**
 * L'image propre à un événement (colonne evenements.image, migration v52).
 *
 * Facultative : sans elle, la photo de couverture du lieu s'affiche. Rangée
 * avec les photos du lieu (uploads/etablissements/), pour que l'application
 * et la page publique la servent par les mêmes fonctions.
 *
 * Un navigateur ne remet jamais un fichier dans un formulaire refusé : l'image
 * reçue attend donc en session pendant qu'on corrige le reste.
 */

require_once __DIR__ . '/uploads.php';

/**
 * L'image à enregistrer d'après le formulaire envoyé.
 *
 * @param array<string, mixed>|null $existant l'événement modifié, null à la création
 * @return array{fichier: ?string, erreur: ?string}
 */
function evenementImageSaisie(?array $existant): array
{
    $cle      = $existant ? (int) $existant['id'] : 0;
    $attente  = $_SESSION['image_evenement'][$cle] ?? null;
    $actuelle = $attente ?? ($existant['image'] ?? null);
    $envoi    = $_FILES['image'] ?? null;

    if (is_array($envoi) && !is_array($envoi['error'] ?? null) && ($envoi['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $res = storeUploadedImage($envoi, venuePhotoDir());
        if (!$res['ok'] || !isset($res['filename'])) {
            return ['fichier' => $actuelle, 'erreur' => 'Image : ' . ($res['error'] ?? 'envoi impossible.')];
        }
        creerMiniature(venuePhotoDir(), $res['filename']);
        if ($attente !== null) {
            deleteStoredImage((string) $attente, venuePhotoDir());
        }
        $_SESSION['image_evenement'][$cle] = $res['filename'];

        return ['fichier' => $res['filename'], 'erreur' => null];
    }

    if (!empty($_POST['retirer_image'])) {
        if ($attente !== null) {
            deleteStoredImage((string) $attente, venuePhotoDir());
            unset($_SESSION['image_evenement'][$cle]);
        }

        return ['fichier' => null, 'erreur' => null];
    }

    return ['fichier' => $actuelle, 'erreur' => null];
}

/** L'événement est enregistré : l'image n'attend plus. */
function evenementImageOublier(int $cle): void
{
    unset($_SESSION['image_evenement'][$cle]);
}

/**
 * Le formulaire est rouvert à neuf : l'image d'une saisie abandonnée est
 * effacée, sauf si un événement ou un paiement en cours s'en sert.
 */
function evenementImageAbandonner(PDO $pdo, int $cle): void
{
    $fichier = $_SESSION['image_evenement'][$cle] ?? null;
    if ($fichier === null) {
        return;
    }
    unset($_SESSION['image_evenement'][$cle]);
    $stmt = $pdo->prepare(
        "SELECT (SELECT COUNT(*) FROM evenements WHERE image = ?)
              + (SELECT COUNT(*) FROM paiements_evenements WHERE statut = 'en_attente' AND valeurs LIKE ?)"
    );
    $stmt->execute([$fichier, '%' . $fichier . '%']);
    if ((int) $stmt->fetchColumn() === 0) {
        deleteStoredImage((string) $fichier, venuePhotoDir());
    }
}

function evenementImageChampHtml(?string $fichier): string
{
    $h = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES);

    return '<div class="champ"><label for="image">Image <span class="champ__aide">(facultatif)</span></label>'
        . '<img id="apercu-image" class="evt-image__apercu" alt="Image de l\'événement"'
        . ($fichier !== null ? ' src="' . $h(venuePhotoUrl($fichier)) . '"' : ' hidden') . '>'
        . '<input type="file" id="image" name="image" accept="image/jpeg,image/png,image/webp" class="saisie" style="padding:10px;"'
        . ' data-image-reduite="apercu-image" aria-describedby="aide-image">'
        . '<span class="champ__aide" id="aide-image">Votre affiche ou une photo, en JPEG, PNG ou WebP. Sans image, la photo de votre lieu s\'affiche.</span>'
        . ($fichier !== null
            ? '<label class="case" style="margin-top:10px;"><input type="checkbox" name="retirer_image" value="1"><span>Retirer cette image</span></label>'
            : '')
        . '</div>';
}
