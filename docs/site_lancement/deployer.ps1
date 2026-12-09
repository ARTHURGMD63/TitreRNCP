# Met le site de lancement en ligne, en une commande, depuis ce poste.
#
#   powershell -ExecutionPolicy Bypass -File docs\site_lancement\deployer.ps1
#
# 1. Prépare le dossier d'envoi (preparer-envoi-ftp.ps1).
# 2. Envoie par FTP, dans « www » de ftp.cluster129.hosting.ovh.net,
#    uniquement les fichiers modifiés depuis le dernier envoi réussi.
#
# Identifiants FTP : demandés au premier lancement, puis gardés chiffrés
# par Windows (DPAPI, lisibles par ce compte sur ce poste seulement) dans
# %APPDATA%\Outsee. Jamais dans le dépôt.
#
# Options :
#   -Tout          renvoie tous les fichiers, même inchangés
#   -Identifiants  redemande l'identifiant et le mot de passe FTP
#   -Essai         affiche ce qui partirait, sans rien envoyer
#   -SignalerTout  signale toutes les pages du sitemap aux moteurs (IndexNow)
#
# Après chaque envoi, les pages modifiées sont signalées par IndexNow à Bing,
# Yandex, Seznam, Naver et Yep : ils viennent les relire sans attendre.
# DuckDuckGo, Yahoo, Ecosia et Qwant reprennent l'index de Bing.

param(
    [switch]$Tout,
    [switch]$Identifiants,
    [switch]$Essai,
    [switch]$SignalerTout,
    [string]$Hote = 'ftp.cluster129.hosting.ovh.net',
    [string]$Dossier = 'www'
)

$ErrorActionPreference = 'Stop'
# PowerShell 5 n'active pas toujours TLS 1.2, exigé par l'API IndexNow.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$coffre = Join-Path $env:APPDATA 'Outsee'
$fichierIdentifiants = Join-Path $coffre "ftp-$Hote.xml"
$fichierManifeste = Join-Path $coffre "ftp-$Hote-envoyes.json"
New-Item -ItemType Directory -Force $coffre | Out-Null
$site = 'https://outsee.fr'
$cleIndexNow = '8371b282e54ddcf982bf3cf802c32660'

# Signale des adresses aux moteurs compatibles IndexNow. Un échec ne bloque
# pas : la mise en ligne est déjà faite, les moteurs passeront plus tard.
function Signaler-Pages([string[]]$adresses) {
    if (-not $adresses) { return }
    $corps = @{ host = 'outsee.fr'; key = $cleIndexNow; keyLocation = "$site/$cleIndexNow.txt"; urlList = $adresses } | ConvertTo-Json
    # Point d'entrée commun, puis celui de Bing (qui partage avec les autres) en secours.
    $erreur = $null
    foreach ($api in 'https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow') {
        try {
            Invoke-WebRequest $api -Method Post -Body ([Text.Encoding]::UTF8.GetBytes($corps)) `
                -ContentType 'application/json; charset=utf-8' -UseBasicParsing | Out-Null
            Write-Output "Signalé aux moteurs (IndexNow) : $($adresses.Count) page(s)."
            return
        } catch { $erreur = $_.Exception.Message }
    }
    Write-Warning "IndexNow n'a pas répondu ($erreur). Les moteurs liront le sitemap plus tard."
}
function Toutes-Les-Pages {
    ([xml](Get-Content (Join-Path $PSScriptRoot 'sitemap.xml') -Raw -Encoding UTF8)).urlset.url | ForEach-Object { $_.loc }
}

# 1. Préparation
& (Join-Path $PSScriptRoot 'preparer-envoi-ftp.ps1')
$local = Join-Path (Split-Path $PSScriptRoot -Parent) 'site_lancement_ftp\www'

# 2. Fichiers modifiés depuis le dernier envoi
$envoyes = @{}
if (-not $Tout -and (Test-Path $fichierManifeste)) {
    (Get-Content $fichierManifeste -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $envoyes[$_.Name] = $_.Value }
}
$apres = @{}
$aEnvoyer = @()
foreach ($f in Get-ChildItem $local -Recurse -File -Force) {
    $relatif = $f.FullName.Substring($local.Length + 1).Replace('\', '/')
    $empreinte = (Get-FileHash $f.FullName -Algorithm SHA256).Hash
    $apres[$relatif] = $empreinte
    if ($envoyes[$relatif] -ne $empreinte) { $aEnvoyer += [pscustomobject]@{ Chemin = $f.FullName; Relatif = $relatif } }
}

if ($aEnvoyer.Count -eq 0) {
    Write-Output 'Rien à envoyer : le site en ligne est déjà à jour.'
    if ($SignalerTout -and -not $Essai) { Signaler-Pages @(Toutes-Les-Pages) }
    exit 0
}
Write-Output "$($aEnvoyer.Count) fichier(s) à envoyer vers $Hote/$Dossier :"
$aEnvoyer | ForEach-Object { Write-Output "  $($_.Relatif)" }
if ($Essai) { Write-Output 'Mode essai : rien n''a été envoyé.'; exit 0 }

# 3. Identifiants
if ($Identifiants -or -not (Test-Path $fichierIdentifiants)) {
    $cred = Get-Credential -Message "Identifiant et mot de passe FTP de $Hote (espace client OVH > Hébergement > FTP-SSH)"
    if (-not $cred) { throw 'Envoi annulé : aucun identifiant saisi.' }
    $cred | Export-Clixml $fichierIdentifiants
}
$cred = Import-Clixml $fichierIdentifiants
$echapper = { param($s) $s.Replace('\', '\\').Replace('"', '\"') }
$utilisateur = & $echapper ($cred.UserName + ':' + $cred.GetNetworkCredential().Password)

# 4. Envoi : un seul appel à curl. La configuration passe par un fichier pour
#    que le mot de passe n'apparaisse pas dans la liste des processus.
#    « ssl » chiffre la connexion quand le serveur l'accepte.
$lignes = @("user = `"$utilisateur`"", 'ftp-create-dirs', 'ssl', 'show-error', 'silent', 'connect-timeout = 20')
foreach ($a in $aEnvoyer) {
    $lignes += "upload-file = `"$(& $echapper $a.Chemin.Replace('\', '/'))`""
    $lignes += "url = `"ftp://$Hote/$Dossier/$($a.Relatif)`""
}
# Fichier de configuration temporaire, en UTF-8 sans BOM (sinon curl lit
# « ﻿user » au lieu de « user »), lisible par ce compte seul et effacé aussitôt.
$fichierCurl = Join-Path $coffre ("curl-" + [guid]::NewGuid() + ".txt")
try {
    [IO.File]::WriteAllText($fichierCurl, ($lignes -join "`n"), (New-Object System.Text.UTF8Encoding $false))
    # Un avertissement de curl sur la sortie d'erreur ne doit pas arrêter le
    # script : seul le code de retour, vérifié plus bas, compte.
    $ErrorActionPreference = 'Continue'
    curl.exe -K $fichierCurl
    $ErrorActionPreference = 'Stop'
} finally {
    Remove-Item $fichierCurl -Force -ErrorAction SilentlyContinue
}
if ($LASTEXITCODE -ne 0) {
    throw "Échec de l'envoi FTP (curl, code $LASTEXITCODE). Si l'identifiant a changé : relancer avec -Identifiants."
}

$apres | ConvertTo-Json | Set-Content $fichierManifeste -Encoding UTF8
Write-Output "En ligne : $($aEnvoyer.Count) fichier(s) envoyé(s)."

# 5. Signalement : les pages publiques modifiées (ou toutes avec -SignalerTout).
if ($SignalerTout) { $pages = @(Toutes-Les-Pages) }
else {
    $publiques = @(Toutes-Les-Pages)
    $pages = @($aEnvoyer | Where-Object { $_.Relatif -like '*.html' } | ForEach-Object {
        if ($_.Relatif -eq 'index.html') { "$site/" } else { "$site/$($_.Relatif)" }
    } | Where-Object { $publiques -contains $_ })
}
Signaler-Pages $pages
