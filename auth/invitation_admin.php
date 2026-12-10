<?php
/**
 * Accepter une invitation d'administrateur (migration v50).
 *
 * Deux étapes :
 *  1. le code de confirmation donné de vive voix + le mot de passe ;
 *  2. la double authentification : QR code, codes de secours, puis un code
 *     de l'application pour prouver qu'elle est bien enregistrée.
 *
 * Rien n'est écrit en base avant la fin de l'étape 2 : entre les deux, le
 * mot de passe (haché) et le secret attendent dans la session, trente
 * minutes au plus. Voir includes/invitations_admin.php.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/site.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/invitations_admin.php';
require_once __DIR__ . '/../includes/journal_admin.php';

$token      = trim(champTexte($_GET['token'] ?? $_POST['token'] ?? ''));
$invitation = $token !== '' ? invitationAdminValide($pdo, $token) : null;
$erreur     = '';
$termine    = false;
$ip         = ipClient();

// L'étape 2 n'appartient qu'à ce lien-là, et ne dure pas.
$attente = $_SESSION['invitation_admin'] ?? null;
if (!is_array($attente)
    || time() - (int) ($attente['a'] ?? 0) > 1800
    || !hash_equals((string) ($attente['token_hash'] ?? ''), hash('sha256', $token))) {
    unset($_SESSION['invitation_admin']);
    $attente = null;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $invitation !== null) {
    csrfVerify();
    $cleLimite = 'invitation-admin:' . substr(hash('sha256', $token), 0, 16);

    if (isRateLimited($pdo, $ip, 10, 900, $cleLimite, 10)) {
        $erreur = 'Trop de tentatives. Réessayez dans quinze minutes.';
    } elseif ($attente === null) {
        // Étape 1 : code de confirmation et mot de passe.
        $code  = champTexte($_POST['code_confirmation'] ?? '');
        $pass1 = (string) ($_POST['password'] ?? '');
        $pass2 = (string) ($_POST['password_confirm'] ?? '');
        $minimum = longueurMinimaleMotDePasse('admin');

        if (!invitationAdminVerifierCode($pdo, $invitation, $code)) {
            recordLoginAttempt($pdo, $ip, $cleLimite);
            $erreur = 'Code de confirmation incorrect. Demandez-le à la personne qui vous a invité.';
            $invitation = invitationAdminValide($pdo, $token); // peut-être bloquée
        } elseif (strlen($pass1) < $minimum) {
            $erreur = "Le mot de passe doit faire au moins $minimum caractères.";
        } elseif ($pass1 !== $pass2) {
            $erreur = 'Les mots de passe ne correspondent pas.';
        } else {
            $attente = [
                'token_hash' => hash('sha256', $token),
                'mdp'        => password_hash($pass1, PASSWORD_DEFAULT),
                'secret'     => totpGenererSecret(),
                'secours'    => totpGenererCodesSecours(),
                'a'          => time(),
            ];
            $_SESSION['invitation_admin'] = $attente;
        }
    } else {
        // Étape 2 : le premier code de l'application.
        $pas = totpVerifier((string) $attente['secret'], champTexte($_POST['code_totp'] ?? ''));
        if ($pas === null) {
            recordLoginAttempt($pdo, $ip, $cleLimite);
            $erreur = 'Code incorrect. Vérifiez que l\'heure de votre téléphone est automatique, puis saisissez le code affiché.';
        } else {
            $userId = invitationAdminFinaliser(
                $pdo, $token, (string) $attente['mdp'], (string) $attente['secret'], $pas,
                array_map('totpEmpreinteSecours', (array) $attente['secours'])
            );
            unset($_SESSION['invitation_admin']);
            $attente = null;
            if ($userId === null) {
                $invitation = null;
            } else {
                clearLoginAttempts($pdo, $ip, $cleLimite);
                journalAdmin($pdo, $userId, 'invitation_admin_acceptee', 'utilisateur', $userId,
                    ['invite_par' => (int) ($invitation['invite_par'] ?? 0)]);
                $termine = true;
            }
        }
    }
}

$options = $attente !== null && $invitation !== null && !$termine
    ? ['scripts' => ['/assets/vendor/qrcode.min.js', '/assets/js/qr-2fa.js']]
    : [];
siteDebut('Rejoindre le back-office — Outsee', $options);
?>
<div class="auth">
  <div class="auth__formulaire">
    <div class="auth__haut">
      <?= marqueSite('', baseUrl('/')) ?>
    </div>
    <main class="auth__corps" id="contenu">
      <h1 class="auth__titre">Rejoindre le <em>back-office.</em></h1>
      <div class="auth__form">

      <?php if ($termine): ?>
        <div class="message message--succes" role="status"><?= iconeSite('check') ?><span>Votre compte administrateur est prêt. Connectez-vous avec votre e-mail, votre mot de passe et le code de votre application.</span></div>
        <a class="bouton bouton--plein bouton--bloc" href="<?= htmlspecialchars(baseUrl('/auth/login.php'), ENT_QUOTES) ?>">Se connecter</a>

      <?php elseif ($invitation === null): ?>
        <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span>Cette invitation est invalide, a expiré ou a déjà servi. Demandez-en une nouvelle à un administrateur.</span></div>

      <?php elseif ($attente === null): ?>
        <p>Bonjour <?= htmlspecialchars((string) $invitation['prenom']) ?>, vous êtes invité à administrer Outsee avec l'adresse
          <strong><?= htmlspecialchars((string) $invitation['email']) ?></strong>.</p>
        <form method="post" class="auth__form" style="margin-top:0;" novalidate autocomplete="off">
          <?= csrfField() ?>
          <input type="hidden" name="token" value="<?= htmlspecialchars($token, ENT_QUOTES) ?>">
          <?php if ($erreur): ?>
            <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span><?= htmlspecialchars($erreur) ?></span></div>
          <?php endif; ?>
          <div class="champ">
            <label for="code_confirmation">Code de confirmation</label>
            <input type="text" id="code_confirmation" name="code_confirmation" required autofocus
                   autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX">
          </div>
          <div class="champ">
            <label for="password">Mot de passe (12 caractères minimum)</label>
            <input type="password" id="password" name="password" autocomplete="new-password" required minlength="12">
          </div>
          <div class="champ">
            <label for="password_confirm">Confirmation</label>
            <input type="password" id="password_confirm" name="password_confirm" autocomplete="new-password" required>
          </div>
          <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">Continuer</button>
        </form>

      <?php else:
        $uri = totpUriEnrolement((string) $attente['secret'], (string) $invitation['email']); ?>
        <p><strong>Dernière étape : la double authentification.</strong> Scannez ce QR code avec votre application
          (Google Authenticator, 1Password…).</p>
        <div id="qr-2fa" data-uri="<?= htmlspecialchars($uri, ENT_QUOTES) ?>"
             style="background:#fff;padding:12px;border-radius:12px;width:max-content;margin:8px 0;"></div>
        <p style="font-size:14px;">Ou saisissez cette clé à la main :<br>
          <code style="word-break:break-all;"><?= htmlspecialchars(trim(chunk_split((string) $attente['secret'], 4, ' '))) ?></code></p>

        <p style="margin-top:12px;"><strong>Codes de secours</strong> : notez-les ailleurs que sur votre téléphone.
          Chacun sert une fois si vous perdez votre téléphone. Ils ne seront plus affichés.</p>
        <ul style="font-family:monospace;columns:2;list-style:none;padding:0;margin:8px 0 16px;">
          <?php foreach ((array) $attente['secours'] as $c): ?>
            <li><?= htmlspecialchars((string) $c) ?></li>
          <?php endforeach; ?>
        </ul>

        <form method="post" class="auth__form" style="margin-top:0;" novalidate autocomplete="off">
          <?= csrfField() ?>
          <input type="hidden" name="token" value="<?= htmlspecialchars($token, ENT_QUOTES) ?>">
          <?php if ($erreur): ?>
            <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span><?= htmlspecialchars($erreur) ?></span></div>
          <?php endif; ?>
          <div class="champ">
            <label for="code_totp">Code affiché par l'application</label>
            <input type="text" id="code_totp" name="code_totp" inputmode="numeric" autocomplete="one-time-code" required autofocus
                   maxlength="6" placeholder="123456">
          </div>
          <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">Créer mon compte</button>
        </form>
      <?php endif; ?>

      </div>
    </main>
  </div>
  <aside class="auth__visuel" aria-hidden="true">
    <h2>Bienvenue dans <em>l'équipe.</em></h2>
  </aside>
</div>
<?php siteFin(); ?>
