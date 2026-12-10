<?php
/**
 * Administrateurs : qui a accès au back-office, et inviter quelqu'un.
 *
 * Le parcours et ses garde-fous sont décrits dans includes/invitations_admin.php.
 * Le code de confirmation n'est affiché qu'une fois, juste après l'envoi :
 * il passe par la session (PRG), jamais par l'URL.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/admin_layout.php';
require_once __DIR__ . '/../includes/invitations_admin.php';
require_once __DIR__ . '/../includes/journal_admin.php';
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/mail.php';
requireAdmin();

$moiId  = (int) $_SESSION['user_id'];
$erreur = '';
$saisie = ['prenom' => '', 'nom' => '', 'email' => ''];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrfVerify();

    if (isset($_POST['annuler'])) {
        $id = (int) $_POST['annuler'];
        if (invitationAdminAnnuler($pdo, $id)) {
            journalAdmin($pdo, $moiId, 'invitation_admin_annuler', 'invitation_admin', $id);
            $_SESSION['admin_flash'] = 'Invitation annulée.';
        }
        header('Location: ' . baseUrl('/admin/administrateurs.php'));
        exit;
    }

    if (isset($_POST['inviter'])) {
        $saisie = [
            'prenom' => trim(champTexte($_POST['prenom'] ?? '')),
            'nom'    => trim(champTexte($_POST['nom'] ?? '')),
            'email'  => trim(champTexte($_POST['email'] ?? '')),
        ];
        $ip        = ipClient();
        $cleLimite = 'invitation-admin:' . $moiId;

        if (isRateLimited($pdo, $ip, 5, 900, $cleLimite, 5)) {
            $erreur = 'Trop de codes faux. Réessayez dans quinze minutes.';
        } elseif (!totpAccepterConnexion($pdo, $moiId, (string) ($_POST['code_totp'] ?? ''))) {
            recordLoginAttempt($pdo, $ip, $cleLimite);
            $erreur = 'Votre code de double authentification est incorrect.';
        } else {
            clearLoginAttempts($pdo, $ip, $cleLimite);
            try {
                $inv  = invitationAdminCreer($pdo, $moiId, $saisie['prenom'], $saisie['nom'], $saisie['email']);
                $lien = urlPublique('/auth/invitation_admin.php?token=' . $inv['token']);
                $moi  = currentUser();
                $par  = trim($moi['prenom'] . ' ' . $moi['nom']) ?: 'Un administrateur';

                $envoye = !estEnLocal()
                    && invitationAdminEnvoyerEmail(strtolower($saisie['email']), $saisie['prenom'], $par, $lien);

                journalAdmin($pdo, $moiId, 'invitation_admin_creer', 'invitation_admin', $inv['id'], ['envoye' => $envoye]);
                $_SESSION['invitation_admin_creee'] = [
                    'nom'    => $saisie['prenom'] . ' ' . $saisie['nom'],
                    'email'  => strtolower($saisie['email']),
                    'code'   => $inv['code'],
                    // Le lien n'est montré que si l'e-mail n'est pas parti.
                    'lien'   => $envoye ? null : $lien,
                ];
                header('Location: ' . baseUrl('/admin/administrateurs.php'));
                exit;
            } catch (InvalidArgumentException $e) {
                $erreur = $e->getMessage();
            }
        }
    }
}

$creee = $_SESSION['invitation_admin_creee'] ?? null;
unset($_SESSION['invitation_admin_creee']);
$flash = $_SESSION['admin_flash'] ?? '';
unset($_SESSION['admin_flash']);

$admins      = administrateursListe($pdo);
$invitations = invitationsAdminEnAttente($pdo);

adminHeader($pdo, 'administrateurs', 'Administrateurs',
    count($admins) . ' ' . pluriel(count($admins), 'compte') . ' avec accès au back-office');
?>

<?php if ($flash): ?>
  <div class="admin-encart" role="status" style="margin-bottom:18px;"><?= htmlspecialchars($flash) ?></div>
<?php endif; ?>

<?php if ($creee): ?>
  <div class="admin-carte" role="status" style="margin-bottom:24px;border-color:var(--succes);">
    <h2 class="admin-titre">Invitation créée pour <?= htmlspecialchars($creee['nom']) ?></h2>
    <p style="margin-bottom:12px;">
      <?php if ($creee['lien'] === null): ?>
        Un e-mail avec le lien est parti à <strong><?= htmlspecialchars($creee['email']) ?></strong>.
      <?php else: ?>
        L'e-mail n'a pas pu partir. Transmettez ce lien à <strong><?= htmlspecialchars($creee['email']) ?></strong> :
      <?php endif; ?>
    </p>
    <?php if ($creee['lien'] !== null): ?>
      <p style="margin-bottom:12px;word-break:break-all;font-family:monospace;font-size:var(--fs-2);">
        <?= htmlspecialchars($creee['lien']) ?>
      </p>
    <?php endif; ?>
    <p style="margin-bottom:6px;">Code de confirmation, à lui donner <strong>de vive voix ou par téléphone</strong> :</p>
    <p style="font-family:monospace;font-size:var(--fs-8);font-weight:var(--fw-bold);letter-spacing:4px;margin-bottom:12px;">
      <?= htmlspecialchars($creee['code']) ?>
    </p>
    <p style="font-size:var(--fs-2);color:var(--gris-fonce);">
      Ce code ne sera plus affiché. Ne l'envoyez pas par le même moyen que le lien : c'est ce qui empêche
      une boîte mail piratée d'ouvrir le back-office. L'invitation expire dans 48 heures.
    </p>
  </div>
<?php endif; ?>

<div class="admin-2col">
  <div style="display:flex;flex-direction:column;gap:24px;min-width:0;">
    <div class="admin-tableau">
      <div class="admin-tableau-defilant">
      <table class="events-table">
        <thead>
          <tr>
            <th scope="col">Administrateur</th>
            <th scope="col">Double authentification</th>
            <th scope="col">Depuis le</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($admins as $a): ?>
          <tr>
            <td data-label="Administrateur" class="est-entete-carte">
              <div style="font-weight:var(--fw-bold);">
                <?= htmlspecialchars($a['prenom'] . ' ' . $a['nom']) ?>
                <?php if ((int) $a['id'] === $moiId): ?>
                  <span style="font-weight:normal;color:var(--gris);">(vous)</span>
                <?php endif; ?>
              </div>
              <div style="font-size:var(--fs-1);color:var(--gris);"><?= htmlspecialchars($a['email']) ?></div>
            </td>
            <td data-label="Double authentification">
              <?= (int) $a['deux_facteurs'] === 1
                    ? adminPastille('Active', 'var(--succes)')
                    : adminPastille('Non activée', 'var(--alerte)') ?>
            </td>
            <td data-label="Depuis le" style="font-size:var(--fs-2);color:var(--gris);white-space:nowrap;">
              <?= $a['created_at'] ? dateFr($a['created_at'], 'j M Y') : '—' ?>
            </td>
          </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
      </div>
    </div>

    <div>
      <h2 class="admin-titre">Invitations en attente</h2>
      <div class="admin-tableau">
        <div class="admin-tableau-defilant">
        <table class="events-table">
          <thead>
            <tr>
              <th scope="col">Invité</th>
              <th scope="col">Par</th>
              <th scope="col">Expire le</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($invitations)): ?>
              <tr><td colspan="4" class="admin-vide">Aucune invitation en attente.</td></tr>
            <?php endif; ?>
            <?php foreach ($invitations as $i): ?>
            <tr>
              <td data-label="Invité" class="est-entete-carte">
                <div style="font-weight:var(--fw-bold);"><?= htmlspecialchars($i['prenom'] . ' ' . $i['nom']) ?></div>
                <div style="font-size:var(--fs-1);color:var(--gris);"><?= htmlspecialchars($i['email']) ?></div>
              </td>
              <td data-label="Par" style="font-size:var(--fs-2);">
                <?= htmlspecialchars(trim(($i['par_prenom'] ?? '') . ' ' . ($i['par_nom'] ?? '')) ?: '—') ?>
              </td>
              <td data-label="Expire le" style="font-size:var(--fs-2);white-space:nowrap;">
                <?= dateFr($i['expire_le'], 'j M Y') ?> à <?= date('H:i', strtotime($i['expire_le'])) ?>
              </td>
              <td data-label="Actions">
                <form method="POST" style="margin:0;" onsubmit="return confirm('Annuler cette invitation ?')">
                  <?= csrfField() ?>
                  <button type="submit" name="annuler" value="<?= (int) $i['id'] ?>" class="btn btn-outline"
                          style="padding:7px 14px;font-size:var(--fs-2);">Annuler</button>
                </form>
              </td>
            </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
        </div>
      </div>
    </div>
  </div>

  <div class="admin-colle" style="position:sticky;top:24px;">
    <form method="POST" class="admin-carte" autocomplete="off">
      <?= csrfField() ?>
      <h2 class="admin-titre">Inviter un administrateur</h2>

      <?php if ($erreur): ?>
        <div class="form-error" role="alert" style="margin-bottom:14px;"><?= htmlspecialchars($erreur) ?></div>
      <?php endif; ?>

      <div class="form-row">
        <div class="form-group">
          <label for="i-prenom">Prénom *</label>
          <input id="i-prenom" type="text" name="prenom" required maxlength="100" value="<?= htmlspecialchars($saisie['prenom']) ?>">
        </div>
        <div class="form-group">
          <label for="i-nom">Nom *</label>
          <input id="i-nom" type="text" name="nom" required maxlength="100" value="<?= htmlspecialchars($saisie['nom']) ?>">
        </div>
      </div>
      <div class="form-group">
        <label for="i-email">E-mail *</label>
        <input id="i-email" type="email" name="email" required maxlength="191" value="<?= htmlspecialchars($saisie['email']) ?>"
               placeholder="prenom@outsee.fr">
      </div>
      <div class="form-group">
        <label for="i-code">Votre code de double authentification *</label>
        <input id="i-code" type="text" name="code_totp" required inputmode="numeric" autocomplete="one-time-code"
               maxlength="20" placeholder="123456">
      </div>
      <button type="submit" name="inviter" value="1" class="btn btn-primary btn-full">Envoyer l'invitation</button>

      <div class="admin-encart" style="margin-top:16px;">
        La personne reçoit un lien par e-mail. Vous obtenez un <strong>code de confirmation</strong> à lui donner de vive voix.
        Avec les deux, elle choisit son mot de passe et active sa double authentification. Son compte n'existe qu'à ce moment-là.
        L'adresse ne doit pas déjà avoir de compte Outsee.
      </div>
    </form>
  </div>
</div>

<?php adminFooter(); ?>
