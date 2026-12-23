<?php
/**
 * Le billet d'une personne inscrite depuis la page publique.
 *
 * Ouvert par le code du pass, celui que contient déjà le QR : qui a ce lien
 * a le billet. Le scan de l'établissement est le même que pour l'application.
 */
require_once __DIR__ . '/includes/site.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/inscription_publique.php';
require_once __DIR__ . '/includes/billet.php';

$billet = billetPublic($pdo, champTexte($_GET['code'] ?? ''));
$e      = $billet !== null ? evenementPublic($pdo, (int) $billet['evenement_id']) : null;
if ($billet === null || $e === null) {
    http_response_code(404);
}
pageSansCache();

$valable = $billet !== null && $e !== null && $billet['statut'] === 'inscrit' && $e['annule_le'] === null;
$etat    = match (true) {
    $billet === null || $e === null  => 'Ce billet est introuvable. Ouvre le lien reçu par e-mail.',
    $e['annule_le'] !== null         => 'Cet événement est annulé.',
    $billet['statut'] === 'checkin'  => 'Ce billet a déjà été scanné à l’entrée.',
    $billet['statut'] === 'annule'   => 'Ce billet est annulé.',
    default                          => '',
};

siteDebut('Mon billet — Outsee', ['prive' => true] + ($valable ? ['scripts' => ['/assets/vendor/qrcode.min.js', '/assets/js/billet.js']] : []));
?>
<main class="billet" id="contenu">
  <?= marqueSite('', baseUrl('/')) ?>
  <?php if (!$valable): ?>
    <h1 class="auth__titre">Mon <em>billet.</em></h1>
    <div class="message message--alerte" role="status"><?= iconeSite('info') ?><span><?= htmlspecialchars($etat) ?></span></div>
  <?php else: ?>
    <div class="message message--succes" role="status"><?= iconeSite('check') ?><span>Tu es inscrit. Garde le lien de cette page : c'est ton billet.</span></div>
    <section class="billet__carte">
      <header>
        <p class="surtitre"><?= htmlspecialchars((string) $e['etablissement']) ?></p>
        <h1><?= htmlspecialchars((string) $e['titre']) ?></h1>
      </header>
      <div id="qr-billet" class="billet__qr" role="img" aria-label="QR code du billet" data-code="outsee:<?= htmlspecialchars((string) $billet['qr_code'], ENT_QUOTES) ?>"></div>
      <p class="billet__numero"><?= htmlspecialchars(numeroBillet((int) $billet['inscription_id'], (string) $billet['qr_code'])) ?></p>
      <ul class="evt__infos">
        <li><?= iconeSite('personne') ?><span><?= htmlspecialchars($billet['prenom'] . ' ' . $billet['nom']) ?></span></li>
        <li><?= iconeSite('calendrier') ?><span><?= htmlspecialchars(dateFr($e['date_heure'], 'D j M') . ' à ' . date('H\hi', (int) strtotime((string) $e['date_heure']))) ?></span></li>
        <li><?= iconeSite('lieu') ?><span><?= htmlspecialchars(evenementPublicLieu($e)) ?></span></li>
        <li><?= iconeSite('ticket') ?><span><?= htmlspecialchars(evenementPublicTarif($e)) ?></span></li>
      </ul>
    </section>
    <p class="billet__note">Billet nominatif, valable une seule fois, avec une pièce d'identité. L'établissement reste maître de son entrée.</p>
  <?php endif; ?>
</main>
<?php siteFin(); ?>
