# Prépare le dossier à déposer par FTP sur l'hébergement OVH
# (ftp.cluster129.hosting.ovh.net), dans le dossier « www ».
#
#   powershell -ExecutionPolicy Bypass -File docs\site_lancement\preparer-envoi-ftp.ps1
#
# Résultat : docs\site_lancement_ftp\www\ (jamais commité : il contient
# envoi\config.php et son mot de passe). Seuls les fichiers utiles partent :
# pas la variante sans tarifs, pas les écrans inutilisés, pas ce script.

$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$cible  = Join-Path (Split-Path $source -Parent) 'site_lancement_ftp\www'

$config = Join-Path $source 'envoi\config.php'
if (-not (Test-Path $config)) { throw "envoi\config.php manquant : copier config.exemple.php et le remplir." }
if ((Get-Content $config -Raw) -match "'motdepasse'\s*=>\s*''") { throw "Le mot de passe SMTP est vide dans envoi\config.php." }
if ((Get-Content $config -Raw) -match "'simulation'\s*=>\s*true") { throw "envoi\config.php est en mode simulation : rien ne partirait." }

# Vide le dossier sans le supprimer : il peut être ouvert ailleurs (terminal, explorateur).
if (Test-Path $cible) { Get-ChildItem $cible -Force | Remove-Item -Recurse -Force -Confirm:$false }
New-Item -ItemType Directory -Force (Join-Path $cible 'envoi'), (Join-Path $cible 'ecrans'), (Join-Path $cible 'polices') | Out-Null

# Toutes les pages publiques ; la variante sans tarifs reste en local.
$pages = Get-ChildItem $source -Filter *.html -File | Where-Object { $_.Name -ne 'etablissements-sans-tarifs.html' } | ForEach-Object { $_.Name }
$racine = 'style.css', 'site.js', 'contact.php', '.htaccess', 'robots.txt', 'sitemap.xml', 'llms.txt',
    'site.webmanifest', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icone-192.png', 'icone-512.png',
    'partage.jpg', 'partage-etablissements.jpg',
    'outsee-plaquette-etablissements.pdf',  # plaquette (plaquette\generer.ps1)
    '8371b282e54ddcf982bf3cf802c32660.txt'  # clé IndexNow (Bing, Yandex, Seznam, Naver...)
foreach ($f in $pages + $racine) {
    Copy-Item (Join-Path $source $f) (Join-Path $cible $f)
}
foreach ($f in '.htaccess', 'smtp.php', 'config.php') {
    Copy-Item (Join-Path $source "envoi\$f") (Join-Path $cible "envoi\$f")
}
Copy-Item (Join-Path $source 'polices\*.woff2'), (Join-Path $source 'polices\Onest-OFL.txt') (Join-Path $cible 'polices')

# Seulement les écrans affichés par les pages.
$html = ($pages | ForEach-Object { Get-Content (Join-Path $source $_) -Raw -Encoding UTF8 }) -join "`n"
Get-ChildItem (Join-Path $source 'ecrans') -File | Where-Object { $html.Contains("ecrans/$($_.Name)") } |
    ForEach-Object { Copy-Item $_.FullName (Join-Path $cible 'ecrans') }

# Photos des fondateurs (page À propos), quand elles sont là.
$equipe = Get-ChildItem (Join-Path $source 'equipe') -File -Filter *.webp -ErrorAction SilentlyContinue |
    Where-Object { $html.Contains("equipe/$($_.Name)") }
if ($equipe) {
    New-Item -ItemType Directory -Force (Join-Path $cible 'equipe') | Out-Null
    $equipe | ForEach-Object { Copy-Item $_.FullName (Join-Path $cible 'equipe') }
}

# Logos des partenaires (page d'accueil).
$partenaires = Get-ChildItem (Join-Path $source 'partenaires') -File -Filter *.webp -ErrorAction SilentlyContinue |
    Where-Object { $html.Contains("partenaires/$($_.Name)") }
if ($partenaires) {
    New-Item -ItemType Directory -Force (Join-Path $cible 'partenaires') | Out-Null
    $partenaires | ForEach-Object { Copy-Item $_.FullName (Join-Path $cible 'partenaires') }
}

$fichiers = Get-ChildItem $cible -Recurse -File -Force
$taille = [math]::Round(($fichiers | Measure-Object Length -Sum).Sum / 1MB, 2)
Write-Output "Prêt : $($fichiers.Count) fichiers, $taille Mo dans $cible"
Write-Output "À déposer dans le dossier « www » de ftp.cluster129.hosting.ovh.net (fichiers cachés .htaccess compris)."
