# Génère la plaquette PDF des établissements à partir de plaquette.html,
# avec le Chrome ou l'Edge installé sur ce poste.
#
#   powershell -ExecutionPolicy Bypass -File docs\site_lancement\plaquette\generer.ps1
#
# Résultat : docs\site_lancement\outsee-plaquette-etablissements.pdf,
# publié avec le site par deployer.ps1.

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'plaquette.html'
$sortie = Join-Path (Split-Path $PSScriptRoot -Parent) 'outsee-plaquette-etablissements.pdf'

$navigateur = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $navigateur) { throw 'Ni Chrome ni Edge trouvé sur ce poste.' }

$profil = Join-Path $env:TEMP ('outsee-plaquette-' + [guid]::NewGuid())
try {
    $url = ([Uri]$source).AbsoluteUri
    if (Test-Path $sortie) { Remove-Item $sortie -Force }
    # Chrome écrit des avertissements sans gravité : seul le fichier produit compte.
    $arguments = @('--headless=new', '--disable-gpu', '--no-first-run', "--user-data-dir=`"$profil`"",
        '--no-pdf-header-footer', '--virtual-time-budget=5000', "--print-to-pdf=`"$sortie`"", $url)
    Start-Process -FilePath $navigateur -ArgumentList $arguments -Wait -WindowStyle Hidden
} finally {
    Remove-Item $profil -Recurse -Force -ErrorAction SilentlyContinue
}
if (-not (Test-Path $sortie)) { throw 'Le PDF n''a pas été créé.' }
Write-Output ("Plaquette : $sortie (" + [math]::Round((Get-Item $sortie).Length / 1KB) + ' Ko)')
