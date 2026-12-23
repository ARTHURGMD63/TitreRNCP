/*
 * Outsee — comportements du site (vitrine, connexion, espace pro).
 * Volontairement minimal : chaque page fonctionne sans JavaScript, ce
 * fichier n'ajoute que le confort.
 */
(function () {
  'use strict';

  /** En-têtes d'un appel JSON en écriture : le jeton CSRF est exigé par le serveur. */
  function enTetesSite() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return {
      'Content-Type': 'application/json',
      'X-CSRF-Token': meta ? meta.getAttribute('content') : ''
    };
  }
  window.enTetesSite = enTetesSite;
  window.BASE_SITE = (document.querySelector('meta[name="base-url"]') || {}).content || '';

  document.addEventListener('DOMContentLoaded', function () {
    // Menu de l'espace pro sur petit écran.
    var pro = document.getElementById('pro');
    var bouton = document.querySelector('button[data-menu-pro]');
    document.querySelectorAll('[data-menu-pro]').forEach(function (el) {
      el.addEventListener('click', function () {
        if (!pro) return;
        var ouvert = pro.classList.toggle('menu-ouvert');
        if (bouton) bouton.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && pro && pro.classList.contains('menu-ouvert')) {
        pro.classList.remove('menu-ouvert');
        if (bouton) bouton.setAttribute('aria-expanded', 'false');
      }
    });

    // Compte à rebours d'une mise en avant : <div data-restant-s="…" data-duree-s="…"> contenant
    // <strong data-compte-a-rebours> (et, en option, <span data-compte-jauge>). Le temps restant
    // vient du serveur, donc l'horloge du navigateur n'a pas d'importance.
    document.querySelectorAll('[data-restant-s]').forEach(function (bloc) {
      var restant = parseInt(bloc.getAttribute('data-restant-s'), 10);
      var duree = parseInt(bloc.getAttribute('data-duree-s'), 10);
      var fin = Date.now() + restant * 1000;
      var compte = bloc.querySelector('[data-compte-a-rebours]');
      var jauge = bloc.querySelector('[data-compte-jauge]');
      if (!compte || isNaN(restant)) return;
      function deux(n) { return (n < 10 ? '0' : '') + n; }
      var timer;
      function tick() {
        var s = Math.max(0, Math.round((fin - Date.now()) / 1000));
        var j = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
        compte.textContent = (j > 0 ? j + ' j ' : '') + (j > 0 || h > 0 ? h + ' h ' : '') + deux(m) + ' min ' + deux(s % 60) + ' s';
        if (jauge && duree > 0) jauge.style.width = Math.min(100, Math.max(0, (duree - s) / duree * 100)) + '%';
        if (s <= 0) {
          clearInterval(timer);
          compte.textContent = 'terminée';
          bloc.classList.add('sponso-chrono--fini');
        }
      }
      timer = setInterval(tick, 1000);
      tick();
    });

    // Confirmation avant une action destructrice : <form data-confirmer="…">.
    document.querySelectorAll('form[data-confirmer]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        if (!window.confirm(form.getAttribute('data-confirmer'))) e.preventDefault();
      });
    });

    // Copier un lien : <button data-copier="https://…">. Sans presse-papiers
    // (page en http, vieux navigateur), le lien s'affiche pour être copié à la main.
    document.querySelectorAll('[data-copier]').forEach(function (b) {
      b.addEventListener('click', function () {
        var lien = b.getAttribute('data-copier');
        var libelle = b.querySelector('[data-copier-libelle]');
        function repli() { window.prompt('Copiez ce lien :', lien); }
        if (!navigator.clipboard) { repli(); return; }
        navigator.clipboard.writeText(lien).then(function () {
          if (!libelle) return;
          var avant = libelle.textContent;
          libelle.textContent = 'Lien copié';
          setTimeout(function () { libelle.textContent = avant; }, 2000);
        }, repli);
      });
    });

    // Image d'un événement : aperçu, et réduction avant l'envoi. Une photo de
    // téléphone dépasse souvent les 2 Mo et 6 000 px qu'accepte le serveur.
    // createImageBitmap et non une URL blob: : la CSP n'autorise que data:.
    document.querySelectorAll('input[type="file"][data-image-reduite]').forEach(function (champ) {
      var apercu = document.getElementById(champ.getAttribute('data-image-reduite'));
      champ.addEventListener('change', function () {
        var fichier = champ.files && champ.files[0];
        if (!fichier || !window.createImageBitmap) return;
        var bouton = champ.form && champ.form.querySelector('button[type="submit"]');
        function fini() { if (bouton) bouton.disabled = false; }
        if (bouton) bouton.disabled = true;
        createImageBitmap(fichier).then(function (img) {
          function dessiner(cote) {
            var ratio = Math.min(1, cote / Math.max(img.width, img.height));
            var toile = document.createElement('canvas');
            toile.width = Math.max(1, Math.round(img.width * ratio));
            toile.height = Math.max(1, Math.round(img.height * ratio));
            var ctx = toile.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, toile.width, toile.height);
            ctx.drawImage(img, 0, 0, toile.width, toile.height);
            return toile;
          }
          if (apercu) { apercu.src = dessiner(600).toDataURL('image/jpeg', 0.8); apercu.hidden = false; }
          if ((Math.max(img.width, img.height) <= 1600 && fichier.size < 1900000) || typeof DataTransfer === 'undefined') return;
          return new Promise(function (suite) {
            dessiner(1600).toBlob(function (blob) {
              if (blob && champ.files[0] === fichier) {
                var lot = new DataTransfer();
                lot.items.add(new File([blob], 'image.jpg', { type: 'image/jpeg' }));
                champ.files = lot.files;
              }
              suite();
            }, 'image/jpeg', 0.85);
          });
        }).then(fini, fini); // Illisible ici : le serveur dira pourquoi.
      });
    });

    // Afficher / masquer un mot de passe : <button data-voir="id-du-champ">.
    document.querySelectorAll('[data-voir]').forEach(function (b) {
      b.addEventListener('click', function () {
        var champ = document.getElementById(b.getAttribute('data-voir'));
        if (!champ) return;
        var visible = champ.type === 'text';
        champ.type = visible ? 'password' : 'text';
        b.textContent = visible ? 'Afficher' : 'Masquer';
      });
    });
  });
})();
