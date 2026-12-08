# Exporte le carrousel LinkedIn : 6 PNG (1080 x 1350) et un PDF de 6 pages,
# avec le Chrome ou l'Edge installé sur ce poste.
#
#   powershell -ExecutionPolicy Bypass -File docs\linkedin\generer-carrousel.ps1

$ErrorActionPreference = 'Stop'
$navigateur = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $navigateur) { throw 'Ni Chrome ni Edge trouvé sur ce poste.' }

$source = ([Uri](Join-Path $PSScriptRoot 'carrousel.html')).AbsoluteUri

function Invoke-Navigateur([string[]] $options, [string] $url) {
    $profil = Join-Path $env:TEMP ('outsee-carrousel-' + [guid]::NewGuid())
    try {
        $arguments = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
            "--user-data-dir=`"$profil`"", '--virtual-time-budget=4000') + $options + @("`"$url`"")
        Start-Process -FilePath $navigateur -ArgumentList $arguments -Wait -WindowStyle Hidden
    } finally {
        Remove-Item $profil -Recurse -Force -ErrorAction SilentlyContinue
    }
}

foreach ($n in 1..6) {
    $png = Join-Path $PSScriptRoot "outsee-carrousel-$n.png"
    Invoke-Navigateur @('--window-size=1080,1350', '--force-device-scale-factor=1', "--screenshot=`"$png`"") "$source`?s=$n"
}
# Le PDF est assemblé à partir des PNG, pas imprimé depuis carrousel.html :
# Chrome convertit mal les ombres des cartes inclinées, qui s'affichent en
# rectangles sombres dans les lecteurs PDF (iPhone, LinkedIn).
$pdf = Join-Path $PSScriptRoot 'outsee-carrousel.pdf'
$pages = Join-Path $PSScriptRoot '_pages-pdf.html'
$images = (1..6 | ForEach-Object { "<img src=`"outsee-carrousel-$_.png`">" }) -join "`n"
@"
<!DOCTYPE html><html><head><meta charset="utf-8"><title>Outsee, sortir ensemble</title><style>
@page { size: 1080px 1350px; margin: 0; }
html, body { margin: 0; }
img { display: block; width: 1080px; height: 1350px; break-after: page; }
</style></head><body>
$images
</body></html>
"@ | Set-Content -Path $pages -Encoding utf8
try {
    Invoke-Navigateur @('--no-pdf-header-footer', "--print-to-pdf=`"$pdf`"") ([Uri]$pages).AbsoluteUri
} finally {
    Remove-Item $pages -Force -ErrorAction SilentlyContinue
}

Get-ChildItem $PSScriptRoot -Filter 'outsee-carrousel*' | ForEach-Object { '{0}  {1} Ko' -f $_.Name, [math]::Round($_.Length / 1KB) }
