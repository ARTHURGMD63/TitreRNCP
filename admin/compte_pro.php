<?php
/**
 * Créer un compte professionnel pour quelqu'un, accès offert.
 *
 * Voir includes/invitations_pro.php. Le lien d'activation n'est affiché
 * qu'une fois, par la session (PRG), jamais par l'URL.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/admin_layout.php';
require_once __DIR__ . '/../includes/invitations_pro.php';
require_once __DIR__ . '/../includes/journal_admin.php';
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/mail.php';
requireAdmin();

$moiId    = (int) $_SESSION['user_id'];
$erreur   = '';
$clientId = (int) champTexte($_POST['client_id'] ?? $_GET['client_id'] ?? '') ?: null;
$saisie   = [
    'etablissement' => '', 'type' => 'bar', 'adresse' => '', 'prenom' => '', 'nom' => '', 'email' => '',
    'offert_jusqu_au' => date('Y-m-d', (int) strtotime('+3 months')),
];

// Depuis une fiche client : on reprend ce qu'elle contient déjà.
if ($clientId !== null) {
    $stmt = $pdo->prepare('SELECT * FROM crm_clients WHERE id = ? AND etablissement_id IS NULL');
    $stmt->execute([$clientId]);
    $fiche = $stmt->fetch();
    if (!$fiche) {
        header('Location: ' . baseUrl('/admin/clients.php'));
        exit;
    }
    $contact = explode(' ', trim((string) $fiche['contact_nom']), 2);
    $saisie  = [
        'etablissement' => (string) $fiche['nom'],
        'type'          => typeEtablissementValide((string) $fiche['categorie']) ? (string) $fiche['categorie'] : 'bar',
        'adresse'       => (string) $fiche['adresse'],
        'prenom'        => $contact[0],
        'nom'           => $contact[1] ?? '',
        'email'         => (string) $fiche['contact_email'],
    ] + $saisie;
}

/** Envoie le lien et le garde pour l'afficher après la redirection. */
$remettreLien = static function (string $email, string $prenom, string $etablissement, string $token): bool {
    $lien   = urlPublique('/auth/activation.php?token=' . $token);
    $envoye = !estEnLocal() && invitationProEnvoyerEmail($email, $prenom, $etablissement, $lien);
    $_SESSION['compte_pro_cree'] = compact('email', 'etablissement', 'lien', 'envoye');

    return $envoye;
};

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrfVerify();

    if (isset($_POST['relancer'])) {
        $inv = invitationProRelancer($pdo, (int) $_POST['relancer']);
        if ($inv !== null) {
            $envoye = $remettreLien($inv['email'], $inv['prenom'], $inv['etablissement'], $inv['token']);
            journalAdmin($pdo, $moiId, 'compte_pro_relancer', 'utilisateur', (int) $_POST['relancer'], ['envoye' => $envoye]);
        }
        header('Location: ' . baseUrl('/admin/compte_pro.php'));
        exit;
    }

    foreach (array_keys($saisie) as $cle) {
        $saisie[$cle] = trim(champTexte($_POST[$cle] ?? ''));
    }
    try {
        $cree   = invitationProCreer($pdo, $moiId, $saisie, $clientId);
        $envoye = $remettreLien(mb_strtolower($saisie['email']), $saisie['prenom'], $saisie['etablissement'], $cree['token']);
        journalAdmin($pdo, $moiId, 'compte_pro_creer', 'utilisateur', $cree['user_id'], ['envoye' => $envoye]);
        header('Location: ' . baseUrl('/admin/compte_pro.php'));
        exit;
    } catch (InvalidArgumentException $ex) {
        $erreur = $ex->getMessage();
    } catch (Throwable $ex) {
        logErreur('Création de compte pro impossible', $ex);
        $erreur = 'Le compte n\'a pas pu être créé. Réessayez dans un instant.';
    }
}

$cree = $_SESSION['compte_pro_cree'] ?? null;
unset($_SESSION['compte_pro_cree']);
$enAttente = invitationsProEnAttente($pdo);

adminHeader($pdo, 'clients', 'Créer un compte pro', 'Accès offert');
$h = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES);
?>
<div style="margin-bottom:20px;"><a href="<?= baseUrl('/admin/clients.php') ?>" class="admin-lien-discret">Retour aux clients</a></div>

<?php if ($cree): ?>
  <div class="admin-carte" role="status" style="margin-bottom:24px;border-color:var(--succes);">
    <h2 class="admin-titre">Lien d'activation de <?= $h($cree['etablissement']) ?></h2>
    <p style="margin-bottom:12px;"><?= $cree['envoye']
        ? 'Un e-mail est parti à <strong>' . $h($cree['email']) . '</strong>. Vous pouvez aussi transmettre ce lien vous-même :'
        : 'L\'e-mail n\'a pas pu partir. Transmettez ce lien à <strong>' . $h($cree['email']) . '</strong> :' ?></p>
    <div class="form-group" style="margin:0;"><input type="text" readonly value="<?= $h($cree['lien']) ?>" aria-label="Lien d'activation" onfocus="this.select()"></div>
    <p style="margin-top:12px;font-size:var(--fs-2);color:var(--gris-fonce);">Valable 7 jours, une seule fois. Il donne accès au compte : envoyez-le seulement à cette personne.</p>
  </div>
<?php endif; ?>

<div class="admin-2col">
  <form method="POST" class="admin-carte" autocomplete="off">
    <?= csrfField() ?>
    <?php if ($clientId !== null): ?><input type="hidden" name="client_id" value="<?= $clientId ?>"><?php endif; ?>
    <h2 class="admin-titre">Nouveau compte</h2>
    <?php if ($erreur !== ''): ?><div class="form-error" role="alert" style="margin-bottom:14px;"><?= $h($erreur) ?></div><?php endif; ?>
    <div class="form-row">
      <div class="form-group"><label for="p-etab">Établissement ou organisateur *</label><input id="p-etab" type="text" name="etablissement" required maxlength="150" value="<?= $h($saisie['etablissement']) ?>"></div>
      <div class="form-group"><label for="p-type">Type *</label>
        <select id="p-type" name="type">
          <?php foreach (typesEtablissement() as $code => $t): ?><option value="<?= $h($code) ?>"<?= $saisie['type'] === $code ? ' selected' : '' ?>><?= $h($t['libelle']) ?></option><?php endforeach; ?>
        </select></div>
    </div>
    <div class="form-group"><label for="p-adresse">Adresse</label><input id="p-adresse" type="text" name="adresse" maxlength="255" value="<?= $h($saisie['adresse']) ?>"></div>
    <div class="form-row">
      <div class="form-group"><label for="p-prenom">Prénom *</label><input id="p-prenom" type="text" name="prenom" required maxlength="100" value="<?= $h($saisie['prenom']) ?>"></div>
      <div class="form-group"><label for="p-nom">Nom *</label><input id="p-nom" type="text" name="nom" required maxlength="100" value="<?= $h($saisie['nom']) ?>"></div>
    </div>
    <div class="form-group"><label for="p-email">E-mail *</label><input id="p-email" type="email" name="email" required maxlength="191" value="<?= $h($saisie['email']) ?>"></div>
    <div class="form-group"><label for="p-fin">Accès offert jusqu'au *</label><input id="p-fin" type="date" name="offert_jusqu_au" required min="<?= date('Y-m-d') ?>" value="<?= $h($saisie['offert_jusqu_au']) ?>"></div>
    <button type="submit" class="btn btn-primary btn-full">Créer le compte et envoyer le lien</button>
    <div class="admin-encart" style="margin-top:16px;">
      Aucune carte bancaire n'est demandée. La personne choisit elle-même son mot de passe, publie son événement,
      puis partage son lien : les gens s'inscrivent sans l'application. À la date de fin, rien n'est coupé
      ni facturé tout seul : changez sa formule depuis sa fiche client. Un club sportif publie depuis l'application, pas depuis le site.
    </div>
  </form>

  <div>
    <h2 class="admin-titre">Pas encore activés</h2>
    <?php if (!$enAttente): ?><p class="admin-vide">Aucun compte en attente.</p><?php endif; ?>
    <?php foreach ($enAttente as $i): ?>
      <div class="admin-carte" style="margin-bottom:12px;">
        <strong><?= $h((string) $i['etablissement']) ?></strong>
        <div style="font-size:var(--fs-2);color:var(--gris);margin:4px 0 12px;"><?= $h($i['prenom'] . ' ' . $i['nom'] . ' · ' . $i['email']) ?></div>
        <form method="POST" style="margin:0;"><?= csrfField() ?>
          <button type="submit" name="relancer" value="<?= (int) $i['id'] ?>" class="btn btn-outline">Renvoyer un lien</button>
        </form>
      </div>
    <?php endforeach; ?>
  </div>
</div>
<?php adminFooter(); ?>
