/*
 * QR code du billet (billet.php), dessiné dans le navigateur par la
 * bibliothèque auto-hébergée qrcode.min.js : le code ne part nulle part.
 */
document.addEventListener('DOMContentLoaded', function () {
  var cible = document.getElementById('qr-billet');
  if (!cible || typeof QRCode === 'undefined') return;
  new QRCode(cible, {
    text: cible.getAttribute('data-code'),
    width: 240,
    height: 240,
    correctLevel: QRCode.CorrectLevel.M
  });
  // La bibliothèque pose le contenu du QR en infobulle : inutile ici.
  cible.removeAttribute('title');
});
