<?php
/**
 * La page publique d'un événement : le lien que partage l'organisateur.
 *
 * On s'y inscrit depuis un navigateur, sans l'application. Deux cas : un
 * nouveau compte, ou un compte Outsee existant (e-mail et mot de passe).
 * Quand l'envoi de SMS est réglé, le numéro d'un nouveau compte se vérifie
 * par un code, comme dans l'application ; la saisie attend alors en session,
 * quinze minutes au plus, mot de passe déjà haché.
 *
 * Les règles sont dans includes/inscription_publique.php.
 */
require_once __DIR__ . '/includes/site.php';
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/inscription_publique.php';
require_once __DIR__ . '/includes/uploads.php';

$id = (int) champTexte($_GET['id'] ?? '');
if ($id <= 0) {
    header('Location: ' . baseUrl('/application.php'));
    exit;
}

$e = evenementPublic($pdo, $id);
if ($e === null) {
    http_response_code(404);
}
$ferme  = $e !== null ? evenementPublicFerme($e) : null;
$erreur = '';
$info   = '';
$mode   = ($_POST['mode'] ?? '') === 'compte' ? 'compte' : 'nouveau';
$ip     = ipClient();

// Saisie en attente du code SMS, propre à cet événement.
$attente = $_SESSION['inscription_publique'] ?? null;
if (!is_array($attente) || (int) $attente['evenement'] !== $id || time() - (int) $attente['a'] > 900) {
    $attente = null;
}

/** Envoie le code SMS ; rend le message d'erreur, ou ''. */
$envoyerCode = static function (string $telephone) use ($pdo, $ip): string {
    if (telephoneLimiteSmsAtteinte($pdo, $ip, $telephone)) {
        return 'Trop de codes demandés. Réessaie dans une heure.';
    }
    $envoi = telephoneEnvoyerCode($pdo, $telephone);
    if ($envoi['statut'] !== 'recent' && $envoi['statut'] !== 'plafond') {
        enregistrerTentative($pdo, 'sms', $ip, $telephone);
    }

    return match ($envoi['statut']) {
        'recent'  => 'Un code vient d’être envoyé. Patiente une minute avant d’en demander un autre.',
        'plafond' => 'L’envoi de SMS est momentanément suspendu. Réessaie plus tard.',
        'echec'   => 'Le SMS n’a pas pu être envoyé. Vérifie le numéro et réessaie.',
        default   => '',
    };
};

if ($e !== null && $ferme === null && $_SERVER['REQUEST_METHOD'] === 'POST') {
    csrfVerify();
    $uid = null;

    if (isset($_POST['recommencer'])) {
        unset($_SESSION['inscription_publique']);
        $attente = null;
    } elseif ($mode === 'compte') {
        $email = trim(champTexte($_POST['email'] ?? ''));
        if (isRateLimited($pdo, $ip, 60, 900, $email, 5)) {
            $erreur = 'Trop de tentatives. Réessaie dans quinze minutes.';
        } else {
            $uid = inscriptionPubliqueConnexion($pdo, $email, is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
            if ($uid === null) {
                recordLoginAttempt($pdo, $ip, $email);
                $erreur = 'E-mail ou mot de passe incorrect.';
            } else {
                clearLoginAttempts($pdo, $ip, $email);
            }
        }
    } elseif (inscriptionLimiteAtteinte($pdo, $ip)) {
        $erreur = 'Trop de tentatives. Réessaie dans quinze minutes.';
    } else {
        $donnees = null;
        $verifie = false;
        if ($attente !== null && isset($_POST['renvoyer'])) {
            $erreur = $envoyerCode((string) $attente['donnees']['telephone']);
            $info   = $erreur === '' ? 'Un nouveau code est parti.' : '';
        } elseif ($attente !== null && isset($_POST['code_telephone'])) {
            if (telephoneCodeVerifier($pdo, (string) $attente['donnees']['telephone'], trim(champTexte($_POST['code_telephone'])))) {
                $donnees = $attente['donnees'];
                $verifie = true;
            } else {
                enregistrerTentative($pdo, 'inscription', $ip);
                $erreur = 'Code incorrect ou expiré.';
            }
        } else {
            ['erreur' => $erreur, 'donnees' => $donnees] = inscriptionPubliqueValider($_POST, $e);
            if ($donnees !== null && telephoneVerificationRequise()) {
                $erreur = $envoyerCode($donnees['telephone']);
                if ($erreur === '') {
                    $attente = ['evenement' => $id, 'a' => time(), 'donnees' => $donnees];
                    $_SESSION['inscription_publique'] = $attente;
                }
                $donnees = null;
            }
        }

        if ($donnees !== null) {
            enregistrerTentative($pdo, 'inscription', $ip);
            ['id' => $nouveau, 'erreur' => $erreur] = inscriptionPubliqueCreerCompte($pdo, $donnees, $verifie);
            if ($verifie) {
                telephoneCodeConsommer($pdo, $donnees['telephone']);
            }
            unset($_SESSION['inscription_publique']);
            $attente = null;
            $uid     = $nouveau > 0 ? $nouveau : null;
        }
    }

    if ($uid !== null) {
        $resultat = evenementInscrire($pdo, $uid, $id);
        $code     = (string) ($resultat['qr_code'] ?? '');
        if ($resultat['success']) {
            billetEnvoyerEmail($pdo, $code, $e);
        }
        if ($code !== '') {
            // Déjà inscrit : on lui rend son billet plutôt qu'une erreur.
            header('Location: ' . baseUrl(billetLien($code)), true, 303);
            exit;
        }
        $erreur = $resultat['message'] . '.';
        // Le compte est créé : une nouvelle tentative passe par la connexion.
        $mode = 'compte';
    }
}

$v     = static fn (string $cle): string => htmlspecialchars(trim(champTexte($_POST[$cle] ?? '')), ENT_QUOTES);
$titre = $e !== null ? (string) $e['titre'] : 'Événement introuvable';
$quand = $e !== null ? dateFr($e['date_heure'], 'D j M') . ' à ' . date('H\hi', (int) strtotime((string) $e['date_heure'])) : '';
$photo = $e !== null && $e['photo'] !== null && is_file(venuePhotoDir() . '/' . $e['photo']) ? venuePhotoUrl((string) $e['photo']) : null;

siteDebut($titre . ' — Outsee', $e === null ? [] : [
    'description' => $quand . ', ' . evenementPublicLieu($e) . '. Inscris-toi en une minute.',
    'partage'     => ['titre' => $titre, 'url' => urlPublique('/view_event.php?id=' . $id), 'image' => urlPublique($photo !== null ? '/uploads/etablissements/' . rawurlencode((string) $e['photo']) : '/Logo.png')],
]);
?>
<div class="auth evt">
  <div class="auth__formulaire">
    <div class="auth__haut"><?= marqueSite('', baseUrl('/')) ?></div>
    <main class="auth__corps" id="contenu">
    <?php if ($e === null): ?>
      <h1 class="auth__titre">Événement <em>introuvable.</em></h1>
      <p class="auth__sous">Ce lien ne mène à aucun événement. Demande le bon lien à l'organisateur.</p>
    <?php else: ?>
      <?php if ($photo !== null): ?><img class="evt__image" src="<?= htmlspecialchars($photo, ENT_QUOTES) ?>" alt=""><?php endif; ?>
      <p class="surtitre" style="color:var(--bleu);"><?= htmlspecialchars((string) $e['etablissement']) ?></p>
      <h1 class="auth__titre evt__titre"><?= htmlspecialchars($titre) ?></h1>
      <ul class="evt__infos">
        <li><?= iconeSite('calendrier') ?><span><?= htmlspecialchars($quand) ?></span></li>
        <li><?= iconeSite('lieu') ?><span><?= htmlspecialchars(evenementPublicLieu($e)) ?></span></li>
        <li><?= iconeSite('ticket') ?><span><?= htmlspecialchars(evenementPublicTarif($e)) ?></span></li>
        <li><?= iconeSite('personne') ?><span>Dès <?= (int) ($e['age_minimum'] ?? AGE_MINIMUM_DEFAUT) ?> ans, pièce d'identité à l'entrée</span></li>
      </ul>
      <?php if (trim((string) $e['description']) !== ''): ?>
        <p class="evt__description"><?= nl2br(htmlspecialchars((string) $e['description'])) ?></p>
      <?php endif; ?>

      <?php if ($ferme !== null): ?>
        <div class="message message--alerte" role="status" style="margin-top:28px;"><?= iconeSite('info') ?><span><?= htmlspecialchars($ferme) ?></span></div>
      <?php else: ?>
        <h2 class="evt__sous-titre" id="inscription">Je m'inscris</h2>
        <?php if ($erreur !== ''): ?>
          <div class="message message--erreur" role="alert"><?= iconeSite('alerte') ?><span><?= htmlspecialchars($erreur) ?></span></div>
        <?php elseif ($info !== ''): ?>
          <div class="message message--succes" role="status"><?= iconeSite('check') ?><span><?= htmlspecialchars($info) ?></span></div>
        <?php endif; ?>

        <?php if ($attente !== null): ?>
          <form method="post" class="auth__form" style="margin-top:18px;">
            <?= csrfField() ?>
            <p>Un code vient de partir par SMS au <strong><?= htmlspecialchars(telephoneAffiche((string) $attente['donnees']['telephone'])) ?></strong>.</p>
            <div class="champ">
              <label for="code_telephone">Code reçu par SMS</label>
              <input type="text" id="code_telephone" name="code_telephone" inputmode="numeric" autocomplete="one-time-code" maxlength="6" autofocus>
            </div>
            <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">Valider mon inscription</button>
            <button type="submit" name="renvoyer" value="1" class="bouton bouton--clair bouton--bloc">Renvoyer un code</button>
            <button type="submit" name="recommencer" value="1" class="bouton bouton--texte bouton--bloc">Changer de numéro</button>
          </form>
        <?php else: ?>
          <details class="evt__volet"<?= $mode === 'nouveau' ? ' open' : '' ?> name="inscription">
            <summary>Première fois sur Outsee</summary>
            <form method="post" class="auth__form" style="margin-top:18px;">
              <?= csrfField() ?>
              <input type="hidden" name="mode" value="nouveau">
              <div class="formulaire__ligne">
                <div class="champ"><label for="prenom">Prénom</label><input type="text" id="prenom" name="prenom" autocomplete="given-name" required maxlength="100" value="<?= $v('prenom') ?>"></div>
                <div class="champ"><label for="nom">Nom</label><input type="text" id="nom" name="nom" autocomplete="family-name" required maxlength="100" value="<?= $v('nom') ?>"></div>
              </div>
              <div class="champ"><label for="email">E-mail</label><input type="email" id="email" name="email" autocomplete="email" required maxlength="191" value="<?= $v('email') ?>" aria-describedby="aide-email"><span class="champ__aide" id="aide-email">Ton billet y sera envoyé.</span></div>
              <div class="champ"><label for="telephone">Mobile</label><input type="tel" id="telephone" name="telephone" autocomplete="tel" required value="<?= $v('telephone') ?>" placeholder="06 12 34 56 78"></div>
              <div class="champ"><label for="date_naissance">Date de naissance</label><input type="date" id="date_naissance" name="date_naissance" autocomplete="bday" required value="<?= $v('date_naissance') ?>"></div>
              <div class="champ"><label for="password">Mot de passe</label><input type="password" id="password" name="password" autocomplete="new-password" required minlength="<?= longueurMinimaleMotDePasse('etudiant') ?>" aria-describedby="aide-mdp"><span class="champ__aide" id="aide-mdp"><?= longueurMinimaleMotDePasse('etudiant') ?> caractères minimum. Il servira aussi dans l'application.</span></div>
              <label class="case"><input type="checkbox" name="cgu" value="1" required<?= !empty($_POST['cgu']) ? ' checked' : '' ?>>
                <span>J'accepte les <a href="<?= htmlspecialchars(baseUrl('/cgu.php'), ENT_QUOTES) ?>" target="_blank" rel="noopener">conditions d'utilisation</a> et la <a href="<?= htmlspecialchars(baseUrl('/confidentialite.php'), ENT_QUOTES) ?>" target="_blank" rel="noopener">politique de confidentialité</a>. L'organisateur voit mon nom et mon numéro.</span></label>
              <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">M'inscrire</button>
            </form>
          </details>
          <details class="evt__volet"<?= $mode === 'compte' ? ' open' : '' ?> name="inscription">
            <summary>J'ai déjà un compte</summary>
            <form method="post" class="auth__form" style="margin-top:18px;">
              <?= csrfField() ?>
              <input type="hidden" name="mode" value="compte">
              <div class="champ"><label for="c-email">E-mail</label><input type="email" id="c-email" name="email" autocomplete="email" required value="<?= $v('email') ?>"></div>
              <div class="champ"><label for="c-password">Mot de passe</label><input type="password" id="c-password" name="password" autocomplete="current-password" required></div>
              <button type="submit" class="bouton bouton--plein bouton--grand bouton--bloc">M'inscrire</button>
              <p class="auth__bas" style="margin-top:0;"><a href="<?= htmlspecialchars(baseUrl('/auth/forgot.php'), ENT_QUOTES) ?>">Mot de passe oublié</a></p>
            </form>
          </details>
        <?php endif; ?>
      <?php endif; ?>
    <?php endif; ?>
    </main>
  </div>
  <?php if ($photo !== null && !empty($e['image'])): // L'affiche de l'événement : entière, sans voile ni texte par-dessus. ?>
  <aside class="auth__visuel evt__visuel evt__visuel--affiche" aria-hidden="true"><img src="<?= htmlspecialchars($photo, ENT_QUOTES) ?>" alt=""></aside>
  <?php else: ?>
  <aside class="auth__visuel evt__visuel" aria-hidden="true"<?= $photo !== null ? ' style="background-image:linear-gradient(rgba(17,17,22,.35),rgba(17,17,22,.75)),url(\'' . htmlspecialchars($photo, ENT_QUOTES) . '\')"' : '' ?>>
    <h2>Une place, <em>un billet.</em></h2>
  </aside>
  <?php endif; ?>
</div>
<?php siteFin(); ?>
