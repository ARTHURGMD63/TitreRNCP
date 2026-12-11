/*
 * QR code d'enrôlement de la double authentification
 * (auth/invitation_admin.php). Dessiné dans le navigateur par la
 * bibliothèque auto-hébergée qrcode.min.js : le secret ne part vers aucun
 * service extérieur.
 */
document.addEventListener('DOMContentLoaded', function () {
  var cible = document.getElementById('qr-2fa');
  if (!cible || typeof QRCode === 'undefined') return;
  new QRCode(cible, {
    text: cible.getAttribute('data-uri'),
    width: 200,
    height: 200,
    correctLevel: QRCode.CorrectLevel.M
  });
});
