<?php
/**
 * Annonces : envoyer une notification aux étudiants, tout de suite ou à une
 * heure choisie. Voir includes/campagnes_push.php.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/admin_layout.php';
require_once __DIR__ . '/../includes/campagnes_push.php';
require_once __DIR__ . '/../includes/journal_admin.php';
requireAdmin();

$moiId  = (int) $_SESSION['user_id'];
$erreur = '';
$saisie = [
    'titre' => '', 'corps' => '', 'page' => '', 'evenement' => '',
    'cible' => 'moi', 'ville' => '', 'ecole' => '', 'quand' => 'maintenant', 'date' => '',
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrfVerify();

    if (isset($_POST['annuler'])) {
        $id = (int) $_POST['annuler'];
        if (campagneAnnuler($pdo, $id)) {
            journalAdmin($pdo, $moiId, 'annonce_annuler', 'push_campagne', $id);
            $_SESSION['admin_flash'] = 'Annonce annulée : elle ne partira pas.';
        }
        header('Location: ' . baseUrl('/admin/notifications.php'));
        exit;
    }

    foreach (array_keys($saisie) as $champ) {
        $saisie[$champ] = trim(champTexte($_POST[$champ] ?? ''));
    }

    $url = $saisie['page'] === 'evenement'
        ? '/evenement/' . (int) $saisie['evenement']
        : ($saisie['page'] !== '' ? $saisie['page'] : null);
    $valeur = $saisie['cible'] === 'ville' ? $saisie['ville'] : ($saisie['cible'] === 'ecole' ? $saisie['ecole'] : null);

    try {
        if ($saisie['page'] === 'evenement' && (int) $saisie['evenement'] <= 0) {
            throw new InvalidArgumentException('Indiquez le numéro de l’événement à ouvrir.');
        }
        $quand = null;
        if ($saisie['quand'] === 'programmer') {
            $quand = campagneLireDate($saisie['date']);
            if ($quand === null) {
                throw new InvalidArgumentException('Choisissez la date et l’heure d’envoi.');
            }
        }
        $id = campagneCreer($pdo, $moiId, $saisie['titre'], $saisie['corps'], $url, $saisie['cible'], $valeur, $quand);
        journalAdmin($pdo, $moiId, 'annonce_creer', 'push_campagne', $id,
            ['cible' => $saisie['cible'], 'programmee' => $quand !== null]);

        if ($quand === null) {
            campagnesPreparer($pdo);
            $n = (int) $pdo->query('SELECT destinataires FROM push_campagnes WHERE id = ' . $id)->fetchColumn();
            $_SESSION['admin_flash'] = 'Annonce envoyée à ' . $n . ' ' . pluriel($n, 'personne')
                . ($n > 0 ? ' : elle part dans la minute' . ($saisie['cible'] !== 'moi' && campagneTombeLaNuit(new DateTimeImmutable()) ? ' (à 8 h, la nuit on n’envoie rien)' : '') . '.' : '.');
        } else {
            $_SESSION['admin_flash'] = 'Annonce programmée le ' . $quand->format('d/m/Y à H:i') . '.'
                . ($saisie['cible'] !== 'moi' && campagneTombeLaNuit($quand) ? ' Cette heure tombe la nuit : elle partira à 8 h.' : '');
        }
        header('Location: ' . baseUrl('/admin/notifications.php'));
        exit;
    } catch (InvalidArgumentException $e) {
        $erreur = $e->getMessage();
    }
}

$flash = $_SESSION['admin_flash'] ?? '';
unset($_SESSION['admin_flash']);

// Combien de personnes chaque cible touche (téléphone actif, annonces non coupées).
$joignables = "FROM users u
                JOIN appareils_push a ON a.user_id = u.id AND a.actif = 1
                LEFT JOIN preferences_push p ON p.user_id = u.id AND p.categorie = 'annonces'
               WHERE u.type = 'etudiant' AND (p.actif IS NULL OR p.actif = 1)";
$nbEtudiants = (int) $pdo->query("SELECT COUNT(DISTINCT u.id) $joignables")->fetchColumn();
$parVille = $pdo->query("SELECT u.ville AS v, COUNT(DISTINCT u.id) AS nb $joignables AND u.ville IS NOT NULL AND u.ville <> '' GROUP BY u.ville ORDER BY u.ville")->fetchAll();
$parEcole = $pdo->query("SELECT u.ecole AS v, COUNT(DISTINCT u.id) AS nb $joignables AND u.ecole IS NOT NULL AND u.ecole <> '' GROUP BY u.ecole ORDER BY u.ecole")->fetchAll();
$nbMoi = count(campagneDestinataires($pdo, 'moi', null, $moiId));

$campagnes = campagnesListe($pdo);
$paris     = campagneParis();
$statuts   = [
    'programmee' => ['Programmée', 'var(--alerte)'],
    'envoyee'    => ['Envoyée', 'var(--succes)'],
    'annulee'    => ['Annulée', 'var(--gris)'],
];
$pages = [
    ''               => 'Rien de particulier (accueil)',
    '/notifications' => 'Les notifications',
    '/wallet'        => 'Le wallet (passes)',
    '/abonnement'    => 'L’abonnement',
    'evenement'      => 'Un événement précis',
];

adminHeader($pdo, 'notifications', 'Notifications', $nbEtudiants . ' ' . pluriel($nbEtudiants, 'étudiant') . ' joignable' . ($nbEtudiants > 1 ? 's' : ''));
?>

<?php if ($flash): ?>
  <div class="admin-encart" role="status" style="margin-bottom:18px;"><?= htmlspecialchars($flash) ?></div>
<?php endif; ?>

<div class="admin-2col">
  <div style="min-width:0;">
    <h2 class="admin-titre">Annonces</h2>
    <div class="admin-tableau">
      <div class="admin-tableau-defilant">
      <table class="events-table">
        <thead>
          <tr>
            <th scope="col">Envoi</th>
            <th scope="col">Message</th>
            <th scope="col">Cible</th>
            <th scope="col">Statut</th>
            <th scope="col">Reçus</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          <?php if (empty($campagnes)): ?>
            <tr><td colspan="6" class="admin-vide">Aucune annonce pour l’instant.</td></tr>
          <?php endif; ?>
          <?php foreach ($campagnes as $c):
            $quand = (new DateTimeImmutable((string) $c['envoyer_le'], campagneUtc()))->setTimezone($paris);
            [$libStatut, $couleur] = $statuts[$c['statut']] ?? [$c['statut'], 'var(--gris)'];
            $cible = campagneCibles()[$c['cible']] ?? $c['cible'];
            if ($c['cible_valeur']) {
                $cible = ($c['cible'] === 'ville' ? 'Ville : ' : 'École : ') . $c['cible_valeur'];
            }
          ?>
          <tr>
            <td data-label="Envoi" style="font-size:var(--fs-2);white-space:nowrap;">
              <?= $quand->format('d/m/Y') ?><br><?= $quand->format('H:i') ?>
            </td>
            <td data-label="Message" class="est-entete-carte" style="min-width:220px;">
              <div style="font-weight:var(--fw-bold);"><?= htmlspecialchars((string) $c['titre']) ?></div>
              <div style="font-size:var(--fs-2);color:var(--gris-fonce);"><?= htmlspecialchars((string) $c['corps']) ?></div>
              <div style="font-size:var(--fs-1);color:var(--gris);margin-top:4px;">
                par <?= htmlspecialchars(trim(($c['par_prenom'] ?? '') . ' ' . ($c['par_nom'] ?? '')) ?: '—') ?>
                <?= $c['url'] ? ' · ouvre ' . htmlspecialchars((string) $c['url']) : '' ?>
              </div>
            </td>
            <td data-label="Cible" style="font-size:var(--fs-2);"><?= htmlspecialchars($cible) ?></td>
            <td data-label="Statut"><?= adminPastille($libStatut, $couleur) ?></td>
            <td data-label="Reçus" style="font-size:var(--fs-2);white-space:nowrap;">
              <?php if ($c['statut'] === 'envoyee'): ?>
                <strong><?= (int) $c['recus'] ?></strong> / <?= (int) $c['destinataires'] ?>
                <?php if ((int) $c['en_attente'] > 0): ?><br><span style="color:var(--gris);"><?= (int) $c['en_attente'] ?> en cours</span><?php endif; ?>
                <?php if ((int) $c['ignores'] > 0): ?><br><span style="color:var(--gris);" title="Plafond du jour atteint, téléphone injoignable…"><?= (int) $c['ignores'] ?> non remis</span><?php endif; ?>
              <?php else: ?>—<?php endif; ?>
            </td>
            <td data-label="Actions">
              <?php if ($c['statut'] === 'programmee'): ?>
                <form method="POST" style="margin:0;" onsubmit="return confirm('Annuler cette annonce ?')">
                  <?= csrfField() ?>
                  <button type="submit" name="annuler" value="<?= (int) $c['id'] ?>" class="btn btn-outline"
                          style="padding:7px 14px;font-size:var(--fs-2);">Annuler</button>
                </form>
              <?php endif; ?>
            </td>
          </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
      </div>
    </div>
  </div>

  <div class="admin-colle" style="position:sticky;top:24px;">
    <form method="POST" class="admin-carte" id="form-annonce">
      <?= csrfField() ?>
      <h2 class="admin-titre">Nouvelle annonce</h2>

      <?php if ($erreur): ?>
        <div class="form-error" role="alert" style="margin-bottom:14px;"><?= htmlspecialchars($erreur) ?></div>
      <?php endif; ?>

      <div class="form-group">
        <label for="a-titre">Titre * <small style="color:var(--gris);">(60 max)</small></label>
        <input id="a-titre" type="text" name="titre" required maxlength="60" value="<?= htmlspecialchars($saisie['titre']) ?>"
               placeholder="Ce soir sur Outsee">
      </div>
      <div class="form-group">
        <label for="a-corps">Message * <small style="color:var(--gris);">(180 max)</small></label>
        <textarea id="a-corps" name="corps" required maxlength="180" rows="3"
                  placeholder="3 soirées à -50 % à Clermont, réserve ta place."><?= htmlspecialchars($saisie['corps']) ?></textarea>
      </div>

      <div class="form-group">
        <label for="a-page">Au toucher, ouvrir</label>
        <select id="a-page" name="page">
          <?php foreach ($pages as $v => $lib): ?>
            <option value="<?= htmlspecialchars($v) ?>" <?= $saisie['page'] === $v ? 'selected' : '' ?>><?= htmlspecialchars($lib) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group" data-si-page="evenement">
        <label for="a-evenement">Numéro de l’événement</label>
        <input id="a-evenement" type="number" name="evenement" min="1" value="<?= htmlspecialchars($saisie['evenement']) ?>"
               placeholder="Visible dans l’adresse de sa page">
      </div>

      <div class="form-group">
        <label for="a-cible">Destinataires</label>
        <select id="a-cible" name="cible">
          <option value="moi" data-nb="<?= $nbMoi ?>" <?= $saisie['cible'] === 'moi' ? 'selected' : '' ?>>Moi seulement, pour tester (<?= $nbMoi ?> téléphone<?= $nbMoi > 1 ? 's' : '' ?>)</option>
          <option value="etudiants" data-nb="<?= $nbEtudiants ?>" <?= $saisie['cible'] === 'etudiants' ? 'selected' : '' ?>>Tous les étudiants (<?= $nbEtudiants ?>)</option>
          <option value="ville" <?= $saisie['cible'] === 'ville' ? 'selected' : '' ?>>Les étudiants d’une ville</option>
          <option value="ecole" <?= $saisie['cible'] === 'ecole' ? 'selected' : '' ?>>Les étudiants d’une école</option>
        </select>
      </div>
      <div class="form-group" data-si-cible="ville">
        <label for="a-ville">Ville</label>
        <select id="a-ville" name="ville">
          <?php foreach ($parVille as $l): ?>
            <option value="<?= htmlspecialchars((string) $l['v']) ?>" data-nb="<?= (int) $l['nb'] ?>" <?= $saisie['ville'] === $l['v'] ? 'selected' : '' ?>>
              <?= htmlspecialchars((string) $l['v']) ?> (<?= (int) $l['nb'] ?>)</option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group" data-si-cible="ecole">
        <label for="a-ecole">École</label>
        <select id="a-ecole" name="ecole">
          <?php foreach ($parEcole as $l): ?>
            <option value="<?= htmlspecialchars((string) $l['v']) ?>" data-nb="<?= (int) $l['nb'] ?>" <?= $saisie['ecole'] === $l['v'] ? 'selected' : '' ?>>
              <?= htmlspecialchars((string) $l['v']) ?> (<?= (int) $l['nb'] ?>)</option>
          <?php endforeach; ?>
        </select>
      </div>

      <fieldset class="form-group" style="border:0;padding:0;margin:0 0 16px;">
        <legend style="font-weight:var(--fw-bold);margin-bottom:8px;">Quand</legend>
        <label style="display:flex;gap:8px;align-items:center;font-weight:normal;">
          <input type="radio" name="quand" value="maintenant" <?= $saisie['quand'] !== 'programmer' ? 'checked' : '' ?>> Maintenant
        </label>
        <label style="display:flex;gap:8px;align-items:center;font-weight:normal;">
          <input type="radio" name="quand" value="programmer" <?= $saisie['quand'] === 'programmer' ? 'checked' : '' ?>> Programmer
        </label>
        <input type="datetime-local" name="date" data-si-quand="programmer" aria-label="Date et heure d’envoi (heure de Paris)"
               value="<?= htmlspecialchars($saisie['date']) ?>" style="margin-top:8px;">
      </fieldset>

      <button type="submit" class="btn btn-primary btn-full">Valider</button>

      <div class="admin-encart" style="margin-top:16px;">
        Commencez par <strong>Moi seulement</strong> pour voir le rendu sur votre téléphone.
        Rien ne part entre 22 h et 8 h : le message attend 8 h (sauf « Moi seulement », qui part tout de suite). Chaque étudiant reçoit au plus deux annonces par jour
        et peut les couper dans ses réglages (« Annonces Outsee »). Les chiffres comptent les étudiants qui ont un
        téléphone enregistré et n’ont pas coupé les annonces.
      </div>
    </form>
  </div>
</div>

<script>
(function () {
  var f = document.getElementById('form-annonce');
  if (!f) return;
  function maj() {
    var page = f.page.value, cible = f.cible.value, quand = f.querySelector('input[name=quand]:checked').value;
    f.querySelectorAll('[data-si-page]').forEach(function (e) { e.style.display = e.getAttribute('data-si-page') === page ? '' : 'none'; });
    f.querySelectorAll('[data-si-cible]').forEach(function (e) { e.style.display = e.getAttribute('data-si-cible') === cible ? '' : 'none'; });
    f.querySelectorAll('[data-si-quand]').forEach(function (e) { e.style.display = e.getAttribute('data-si-quand') === quand ? '' : 'none'; });
  }
  f.addEventListener('change', maj);
  maj();
  f.addEventListener('submit', function (ev) {
    var cible = f.cible.value, choix = cible === 'ville' ? f.ville : (cible === 'ecole' ? f.ecole : f.cible);
    var opt = choix.options[choix.selectedIndex];
    var nb = opt ? opt.getAttribute('data-nb') : '?';
    var quand = f.querySelector('input[name=quand]:checked').value === 'programmer' ? 'programmer pour' : 'envoyer maintenant à';
    if (!confirm('Confirmer : ' + quand + ' ' + nb + ' personne(s) ?')) ev.preventDefault();
  });
})();
</script>

<?php adminFooter(); ?>
