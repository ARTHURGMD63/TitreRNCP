#!/usr/bin/env bash
# ============================================================
#  Outsee — préparation du VPS (Ubuntu 24.04 ou 26.04 LTS).
#
#  La version de PHP n'est pas figée : on installe celle de la distribution
#  (8.3 sous 24.04, 8.5 sous 26.04) et on la détecte ensuite.
#
#  À lancer en root sur le VPS neuf, depuis une copie de ce dossier deploy/ :
#      sudo bash installer_serveur.sh outsee.fr arthur@exemple.fr
#
#  Peut être relancé sans danger : le mot de passe de la base n'est pas
#  changé si config.local.php existe déjà, et le certificat n'est pas
#  redemandé s'il existe. Pour seulement réappliquer cron, nginx, PHP,
#  logrotate et la sauvegarde après un déploiement : appliquer_config.sh,
#  que ce script appelle aussi.
#
#  Ce que fait le script, et rien d'autre :
#    - pare-feu (SSH, HTTP, HTTPS), fail2ban, mises à jour de sécurité auto ;
#    - nginx, PHP-FPM de la distribution (+ APCu, GD, cURL…), MariaDB, certbot ;
#    - un compte « deploy » pour GitHub Actions, sans mot de passe ;
#    - l'arborescence /var/www/outsee/{releases,shared,current} ;
#    - la base « outsee » et son utilisateur aux droits limités ;
#    - le certificat HTTPS Let's Encrypt ;
#    - les fichiers de configuration de deploy/ (MariaDB ici ; nginx, PHP,
#      cron, logrotate et la sauvegarde par appliquer_config.sh).
#
#  Le DNS du domaine (A et AAAA vers le VPS) doit déjà pointer ici, sinon
#  Let's Encrypt échoue : le script s'arrête alors avant nginx en HTTPS.
# ============================================================
set -euo pipefail

DOMAINE="${1:?Usage : installer_serveur.sh <domaine> <email-letsencrypt>}"
EMAIL_CERT="${2:?Usage : installer_serveur.sh <domaine> <email-letsencrypt>}"
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE=/var/www/outsee
# Domaine nu (outsee.fr) : on demande aussi www.<domaine>. Sous-domaine
# (app.outsee.fr) : lui seul. Les e-mails partent toujours du domaine nu.
DOMAINE_MAIL="$(printf '%s' "$DOMAINE" | awk -F. '{print $(NF-1) "." $NF}')"
if [ "$DOMAINE" = "$DOMAINE_MAIL" ]; then
    NOMS_CERT=(-d "$DOMAINE" -d "www.$DOMAINE")
else
    NOMS_CERT=(-d "$DOMAINE")
fi

echo "== Système"
timedatectl set-timezone Europe/Paris
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get -y upgrade
DEBIAN_FRONTEND=noninteractive apt-get -y install \
    nginx mariadb-server certbot \
    php-fpm php-cli php-mysql php-mbstring php-gd php-curl \
    php-intl php-xml php-zip php-apcu \
    ufw fail2ban unattended-upgrades rsync acl logrotate gnupg
# Version de PHP fournie par la distribution (8.3 sous 24.04, 8.5 sous 26.04).
PHP_V="$(php -r 'echo PHP_MAJOR_VERSION, ".", PHP_MINOR_VERSION;')"
# OPcache : paquet à part jusqu'à PHP 8.4, intégré à PHP depuis 8.5.
if apt-cache policy "php${PHP_V}-opcache" | grep -q 'Candidate: [0-9]'; then
    DEBIAN_FRONTEND=noninteractive apt-get -y install "php${PHP_V}-opcache"
fi
php -r 'exit(function_exists("opcache_get_status") ? 0 : 1);' \
    || { echo "OPcache absent de PHP ${PHP_V}." >&2; exit 1; }
echo "   PHP ${PHP_V}"

echo "== Pare-feu"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== Réglages système (files d'attente réseau)"
cat > /etc/sysctl.d/99-outsee.conf <<'EOF'
net.core.somaxconn = 4096
net.ipv4.tcp_max_syn_backlog = 4096
EOF
sysctl --system >/dev/null

echo "== Compte de déploiement"
if ! id deploy >/dev/null 2>&1; then
    adduser --disabled-password --gecos "" deploy
fi
usermod -aG www-data deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
# Le déploiement recharge PHP-FPM, et rien d'autre. Ne JAMAIS ajouter ici
# appliquer_config.sh ni un script de /var/www/outsee : le compte deploy peut
# réécrire ces fichiers, ce serait lui donner root.
echo "deploy ALL=(root) NOPASSWD: /usr/bin/systemctl reload php${PHP_V}-fpm" > /etc/sudoers.d/outsee-deploy
chmod 440 /etc/sudoers.d/outsee-deploy
visudo -cf /etc/sudoers.d/outsee-deploy

echo "== Arborescence"
# 2755 et pas 2775 : un dossier modifiable par le groupe www-data laisserait
# PHP renommer ou remplacer ce qu'il contient (config.local.php, le lien
# current), puis faire exécuter son fichier par deploy au déploiement
# suivant. Seul shared/uploads est à www-data.
install -d -o deploy -g www-data -m 2755 "$RACINE" "$RACINE/releases" "$RACINE/shared"
install -d -o www-data -g www-data -m 2775 \
    "$RACINE/shared/uploads" "$RACINE/shared/uploads/avatars" \
    "$RACINE/shared/uploads/etablissements" "$RACINE/shared/uploads/evenements"
install -d -o www-data -g www-data -m 750 /var/log/outsee
# Journal de la sauvegarde : root l'écrit, donc dans un dossier à root. Dans
# /var/log/outsee (www-data), le compte web pouvait remplacer le fichier par
# un lien symbolique et faire écrire root où il voulait (audit DEP-02).
install -d -o root -g root -m 750 /var/log/outsee-sauvegarde
# Sauvegardes : root seul. Leur date, elle, va dans un témoin lisible par
# PHP (/var/lib/outsee/derniere_sauvegarde) pour la sonde de santé.
install -d -o root -g root -m 700 /var/backups/outsee
install -d -o root -g root -m 755 /var/lib/outsee
# Réglages de la copie distante des sauvegardes (sauvegarde.conf).
install -d -o root -g root -m 700 /etc/outsee
install -d /var/www/certbot

echo "== Base de données"
cp "$ICI/mariadb/99-outsee.cnf" /etc/mysql/mariadb.conf.d/99-outsee.cnf
systemctl restart mariadb
CONFIG="$RACINE/shared/config.local.php"
mariadb -e "CREATE DATABASE IF NOT EXISTS outsee CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if [ -f "$CONFIG" ]; then
    # Relance : le mot de passe en service est gardé tel quel. Le changer
    # couperait l'application jusqu'à ce que quelqu'un le reporte à la main.
    MDP_BASE="$(php -r '$c = require $argv[1]; echo is_array($c) ? (string) ($c["pass"] ?? "") : "";' "$CONFIG")"
    [ -n "$MDP_BASE" ] || { echo "Aucun mot de passe ('pass') dans $CONFIG." >&2; exit 1; }
    echo "   $CONFIG existe : mot de passe de la base inchangé."
else
    MDP_BASE="$(openssl rand -base64 30 | tr -d '/+=' | cut -c1-32)"
fi
# Barres obliques inverses et apostrophes doublées pour la chaîne SQL (un
# mot de passe saisi à la main dans config.local.php peut en contenir).
MDP_SQL="$(printf '%s' "$MDP_BASE" | sed -e 's/\\/\\\\/g' -e "s/'/''/g")"
mariadb <<SQL
CREATE USER IF NOT EXISTS 'outsee'@'localhost' IDENTIFIED BY '${MDP_SQL}';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES,
      CREATE TEMPORARY TABLES, LOCK TABLES, CREATE ROUTINE, ALTER ROUTINE, EXECUTE
   ON outsee.* TO 'outsee'@'localhost';
FLUSH PRIVILEGES;
SQL

echo "== Configuration de l'application"
if [ ! -f "$CONFIG" ]; then
    # Le compte peut venir d'une installation précédente sans
    # config.local.php : il reçoit le mot de passe qu'on va y écrire.
    mariadb -e "ALTER USER 'outsee'@'localhost' IDENTIFIED BY '${MDP_SQL}';"
    sed -e "s|@__DOMAINE__|@${DOMAINE_MAIL}|g" -e "s|__DOMAINE__|${DOMAINE}|g" \
        -e "s|__MOT_DE_PASSE_BASE__|${MDP_BASE}|g" \
        "$ICI/config.local.production.example.php" > "$CONFIG"
    chown deploy:www-data "$CONFIG"
    chmod 640 "$CONFIG"
    echo "   $CONFIG créé : compléter Stripe, SMTP et alerte_email avant l'ouverture."
else
    echo "   $CONFIG existe déjà : laissé tel quel."
fi

echo "== Certificat HTTPS"
if [ ! -f "/etc/letsencrypt/live/$DOMAINE/fullchain.pem" ]; then
    rm -f /etc/nginx/sites-enabled/default
    cat > /etc/nginx/sites-available/outsee-acme.conf <<EOF
server { listen 80; listen [::]:80; server_name ${DOMAINE} www.${DOMAINE};
         location ^~ /.well-known/acme-challenge/ { root /var/www/certbot; }
         location / { return 404; } }
EOF
    ln -sf /etc/nginx/sites-available/outsee-acme.conf /etc/nginx/sites-enabled/outsee-acme.conf
    systemctl reload nginx
    certbot certonly --webroot -w /var/www/certbot "${NOMS_CERT[@]}" \
        --email "$EMAIL_CERT" --agree-tos --non-interactive
    rm -f /etc/nginx/sites-enabled/outsee-acme.conf
else
    echo "   certificat déjà présent pour $DOMAINE."
fi
touch /etc/letsencrypt/cli.ini
grep -q '^deploy-hook' /etc/letsencrypt/cli.ini || echo 'deploy-hook = systemctl reload nginx' >> /etc/letsencrypt/cli.ini

echo "== PHP, nginx, tâches planifiées, journaux, sauvegarde"
bash "$ICI/appliquer_config.sh" "$DOMAINE"

echo
echo "Serveur prêt. Il reste :"
echo "  1. coller la clé publique de déploiement GitHub dans /home/deploy/.ssh/authorized_keys ;"
echo "  2. compléter $CONFIG (Stripe, SMTP, alerte_email) ;"
echo "  3. importer la base (docs/DEPLOIEMENT_VPS_OVH.md, étape 5) ;"
echo "  4. régler la copie distante des sauvegardes (/etc/outsee/sauvegarde.conf,"
echo "     docs/DEPLOIEMENT_VPS_OVH.md, étape 9) ;"
echo "  5. lancer le workflow « Déploiement VPS » depuis GitHub."
