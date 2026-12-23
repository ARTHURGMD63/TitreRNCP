<?php
/**
 * Activer un compte professionnel créé par l'équipe Outsee.
 *
 * Le lien vient de admin/compte_pro.php. La personne choisit son mot de
 * passe, atteste sa majorité et accepte les conditions : l'administrateur ne
 * peut pas le faire à sa place. Voir includes/invitations_pro.php.
 */
require_once __DIR__ . '/../includes/site.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/invitations_pro.php';

$token  = trim(champTexte($_GET['token'] ?? $_POST['token'] ?? ''));
$compte = invitationProValide($pdo, $token);
$erreur = '';
$min    = longueurMinimaleMotDePasse('partenaire');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $compte !== null) {
    csrfVerify();
    $pass1     = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    $pass2     = is_string($_POST['password_confirm'] ?? null) ? $_POST['password_confirm'] : '';
    $naissance = trim(champTexte($_POST['date_naissance'] ?? ''));
    $age       = ageEnAnnees($naissance);

    if (strlen($pass1) < $min) {
        $erreur = "Le mot de passe doit faire au moins $min caractères.";
    } elseif ($pass1 !== $pass2) {
        $erreur = 'Les mots de passe ne correspondent pas.';
    } elseif ($age === null || $age > 120) {
        $erreur = 'Merci d’indiquer une date de naissance valide.';
    } elseif ($age < 18) {
        $erreur = 'La personne qui gère le compte doit être majeure.';
    } elseif (empty($_POST['cgu'])) {
        $erreur = 'Merci d’accepter les conditions générales pour continuer.';
    } elseif (!invitationProActiver($pdo, $token, $pass1, $naissance)) {
        $compte = null;
    } else {
        $stmt = $pdo->prepare('SELECT id, prenom, nom, password FROM users WHERE id = ?');
        $stmt->execute([(int) $compte['id']]);
        $u = $stmt->fetch();
        // Une session déjà ouverte sur ce navigateur (celle de l'administrateur
        // qui essaie son lien) ne doit rien laisser au nouveau compte.
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['user_id']      = (int) $u['id'];
        $_SESSION['user_prenom']  = $u['prenom'];
        $_SESSION['user_nom']     = $u['nom'];
        $_SESSION['user_type']    = 'partenaire';
        $_SESSION['user_ecole']   = '';
        $_SESSION['identifiants'] = empreinteIdentifiants((string) $u['password']);
        flashPro('Votre espace est prêt. Publiez votre événement, puis copiez son lien d’inscription.');
        header('Location: ' . baseUrl('/partenaire/create_event.php'));
        exit;
    }
}

siteDebut('Activer mon espace pro — Outsee', ['prive' => true]);
?>
<div class="auth">
  <div class="auth__formulaire">
    <div class="auth__haut"><?= marqueSite('pro', baseUrl('/')) ?></div>
    <main class="auth__corps" id="contenu">
      <h1 class="auth__titre">Activez votre <em>espace pro.</em></h1>
      <?php if ($compte === null): ?>
        <div class="auth__form">
          <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span>Ce lien a expiré ou a déjà servi. Connectez-vous, ou demandez un nouveau lien à l'équipe Outsee.</span></div>
          <a class="bouton bouton--clair bouton--bloc" href="<?= htmlspecialchars(baseUrl('/auth/login.php'), ENT_QUOTES) ?>">Se connecter</a>
        </div>
      <?php else: ?>
        <p class="auth__sous"><?= htmlspecialchars((string) $compte['etablissement']) ?>, avec l'adresse <strong><?= htmlspecialchars((string) $compte['email']) ?></strong>.</p>
        <form method="post" class="auth__form">
          <?= csrfField() ?>
          <input type="hidden" name="token" value="<?= htmlspecialchars($token, ENT_QUOTES) ?>">
          <?php if ($erreur !== ''): ?>
            <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span><?= htmlspecialchars($erreur) ?></span></div>
          <?php endif; ?>
          <div class="champ"><label for="password">Mot de passe</label><input type="password" id="password" name="password" autocomplete="new-password" required minlength="<?= $min ?>" aria-describedby="aide-mdp"><span class="champ__aide" id="aide-mdp"><?= $min ?> caractères minimum.</span></div>
          <div class="champ"><label for="password_confirm">Confirmation</label><input type="password" id="password_confirm" name="password_confirm" autocomplete="new-password" required></div>
          <div class="champ"><label for="date_naissance">Date de naissance</label><input type="date" id="date_naissance" name="date_naissance" autocomplete="bday" required value="<?= htmlspecialchars(champTexte($_POST['date_naissance'] ?? ''), ENT_QUOTES) ?>" aria-describedby="aide-naissance"><span class="champ__aide" id="aide-naissance">Le gérant du compte doit être majeur.</span></div>
          <label class="case"><input type="checkbox" name="cgu" value="1" required>
            <span>J'accepte les <a href="<?= htmlspecialchars(baseUrl('/cgu.php'), ENT_QUOTES) ?>" target="_blank" rel="noopener">conditions générales d'utilisation</a>, les <a href="<?= htmlspecialchars(baseUrl('/cgv.php'), ENT_QUOTES) ?>" target="_blank" rel="noopener">conditions générales de vente</a> et la <a href="<?= htmlspecialchars(baseUrl('/confidentialite.php'), ENT_QUOTES) ?>" target="_blank" rel="noopener">politique de confidentialité</a>.</span></label>
          <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">Activer mon espace</button>
        </form>
      <?php endif; ?>
    </main>
  </div>
  <aside class="auth__visuel" aria-hidden="true"><h2>Votre événement, <em>en ligne en quelques minutes.</em></h2></aside>
</div>
<?php siteFin(); ?>
