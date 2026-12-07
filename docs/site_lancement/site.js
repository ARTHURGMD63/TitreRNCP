(() => {
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const racine = document.documentElement;

  // Menu sur téléphone et tablette.
  const nav = document.getElementById('nav');
  const bouton = nav.querySelector('.nav__menu');
  bouton.addEventListener('click', () => {
    const ouvert = nav.classList.toggle('ouvert');
    bouton.setAttribute('aria-expanded', String(ouvert));
  });
  nav.querySelectorAll('.nav__liens a, .nav__cta').forEach((a) => a.addEventListener('click', () => {
    nav.classList.remove('ouvert');
    bouton.setAttribute('aria-expanded', 'false');
  }));

  // Apparitions au défilement.
  const vus = new IntersectionObserver((entrees) => {
    entrees.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('vu'); vus.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.apparait, [data-stats]').forEach((el) => vus.observe(el));

  // Compteurs : les prix et les chiffres défilent jusqu'à leur valeur, une seule fois.
  const compteurs = document.querySelectorAll('[data-compteur]');
  if (!calme && compteurs.length) {
    const compter = (el) => {
      const cible = Number(el.dataset.compteur);
      const dec = el.dataset.decimales !== undefined ? Number(el.dataset.decimales) : (String(el.dataset.compteur).includes('.') ? 2 : 0);
      const format = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      const debut = performance.now(), duree = 1300;
      // L'anneau de présence suit le chiffre : même rendu dans tous les navigateurs.
      const anneau = el.closest('.anneau');
      const pas = (t) => {
        const k = Math.min(1, (t - debut) / duree);
        const v = cible * (1 - Math.pow(1 - k, 3));
        el.textContent = format.format(v);
        if (anneau) anneau.style.setProperty('--p', v);
        if (k < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    };
    document.querySelectorAll('.anneau').forEach((a) => a.style.setProperty('--p', 0));
    const obs = new IntersectionObserver((entrees) => {
      entrees.forEach((e) => { if (e.isIntersecting) { compter(e.target); obs.unobserve(e.target); } });
    }, { threshold: 0.6 });
    compteurs.forEach((el) => obs.observe(el));
  }

  // Onglets des espaces : la teinte du logo suit l'espace choisi, comme dans l'appli.
  const onglets = [...document.querySelectorAll('[role="tab"]')];
  const images = [...document.querySelectorAll('[data-pile] img')];
  const halo = document.querySelector('[data-halo]');
  const tuileTeinte = document.querySelector('[data-tuile-teinte]');
  const choisir = (onglet, focus) => {
    onglets.forEach((o) => {
      const actif = o === onglet;
      o.setAttribute('aria-selected', String(actif));
      o.tabIndex = actif ? 0 : -1;
      document.getElementById(o.getAttribute('aria-controls')).hidden = !actif;
    });
    images.forEach((img, i) => img.classList.toggle('actif', i === Number(onglet.dataset.ecran)));
    const teinte = onglet.dataset.teinte;
    racine.style.setProperty('--teinte', teinte);
    if (halo) halo.style.setProperty('--teinte-rub', teinte);
    if (tuileTeinte) tuileTeinte.style.setProperty('--c', getComputedStyle(onglet).getPropertyValue('--c'));
    if (focus) onglet.focus();
  };
  onglets.forEach((o, i) => {
    o.addEventListener('click', () => choisir(o));
    o.addEventListener('keydown', (e) => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (pas) { e.preventDefault(); choisir(onglets[(i + pas + onglets.length) % onglets.length], true); }
    });
  });

  // Hors de la section des espaces, le logo reprend le bleu.
  const sectionApp = document.getElementById('appli');
  if (sectionApp) new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) racine.style.setProperty('--teinte', '#1D55F0');
    else {
      const actif = onglets.find((o) => o.getAttribute('aria-selected') === 'true');
      if (actif) racine.style.setProperty('--teinte', actif.dataset.teinte);
    }
  }, { threshold: 0.3 }).observe(sectionApp);

  // Héros : la scène s'incline légèrement sous la souris.
  const scene = document.querySelector('[data-scene]');
  const flottants = [...document.querySelectorAll('[data-profondeur]')];
  const heros = document.querySelector('.heros');
  if (!calme && scene && window.matchMedia('(hover: hover)').matches) {
    let cible = { x: 0, y: 0 }, courant = { x: 0, y: 0 }, anim = null;
    const boucle = () => {
      courant.x += (cible.x - courant.x) * 0.08;
      courant.y += (cible.y - courant.y) * 0.08;
      scene.style.transform = `rotateY(${courant.x * 6}deg) rotateX(${-courant.y * 4}deg)`;
      flottants.forEach((el) => {
        const d = Number(el.dataset.profondeur);
        el.style.transform = `translate3d(${courant.x * d}px, ${courant.y * d}px, 0)`;
      });
      document.querySelectorAll('.heros .tel__reflet').forEach((r) => r.style.setProperty('--angle-reflet', `${115 + courant.x * 25}deg`));
      anim = Math.abs(cible.x - courant.x) + Math.abs(cible.y - courant.y) > 0.001 ? requestAnimationFrame(boucle) : null;
    };
    heros.addEventListener('pointermove', (e) => {
      const b = heros.getBoundingClientRect();
      cible = { x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 };
      if (!anim) anim = requestAnimationFrame(boucle);
    });
    heros.addEventListener('pointerleave', () => { cible = { x: 0, y: 0 }; if (!anim) anim = requestAnimationFrame(boucle); });
  }

  // Formulaires : envoi en arrière-plan, réponse affichée sous le bouton.
  const icone = (id) => `<svg class="icone" aria-hidden="true"><use href="#${id}"/></svg>`;
  const afficher = (zone, ok, message) => {
    zone.className = 'formulaire__retour ' + (ok ? 'ok' : 'erreur');
    zone.innerHTML = icone(ok ? 'i-ok' : 'i-alerte');
    zone.append(document.createTextNode(message));
  };
  document.querySelectorAll('[data-formulaire]').forEach((form) => {
    form.elements.t.value = String(Date.now());
    const zone = form.querySelector('[data-retour]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const invalides = [...form.querySelectorAll('[required]')].filter((c) => !c.checkValidity());
      form.querySelectorAll('.champ').forEach((c) => c.removeAttribute('aria-invalid'));
      if (invalides.length) {
        invalides.forEach((c) => c.setAttribute('aria-invalid', 'true'));
        invalides[0].focus();
        afficher(zone, false, invalides.some((c) => c.type === 'email' && c.value)
          ? 'Cette adresse e-mail ne semble pas valide.'
          : 'Merci de remplir les champs marqués d\'un astérisque.');
        return;
      }
      const bouton = form.querySelector('button[type="submit"]');
      bouton.disabled = true;
      try {
        const rep = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        const json = await rep.json();
        afficher(zone, json.ok, json.message);
        if (json.ok) form.querySelectorAll('.champ').forEach((c) => { if (c.tagName !== 'SELECT') c.value = ''; });
      } catch {
        afficher(zone, false, 'L\'envoi a échoué. Vérifiez votre connexion, ou écrivez-nous à contact@outsee.fr.');
      } finally {
        bouton.disabled = false;
      }
    });
  });

  // Sans JavaScript, contact.php renvoie ici avec ?envoi=ok ou ?envoi=erreur.
  const envoi = new URLSearchParams(location.search).get('envoi');
  const zoneRetour = document.querySelector('[data-retour]');
  if (envoi && zoneRetour) {
    afficher(zoneRetour, envoi === 'ok', envoi === 'ok'
      ? 'Merci, c\'est bien reçu.'
      : 'L\'envoi a échoué. Réessayez, ou écrivez-nous à contact@outsee.fr.');
  }

  // Les boutons « Choisir … » des tarifs préremplissent la formule.
  const choixFormule = document.querySelector('[data-choix-formule]');
  document.querySelectorAll('[data-formule]').forEach((a) => a.addEventListener('click', () => {
    if (choixFormule) choixFormule.value = a.dataset.formule;
  }));

  // Galerie en carrousel 3D : chaque écran pivote selon sa distance au centre.
  // Les positions sont mesurées une fois (offsetLeft, insensible aux
  // rotations) ; au défilement, on ne fait que des calculs et on n'écrit que
  // transform et opacity, que le navigateur anime sans recalculer la page.
  const piste = document.querySelector('[data-galerie]');
  if (piste) {
    const items = [...piste.querySelectorAll('.galerie__item')];
    let centres = [], largeur = 1, attente = null;
    const derniers = items.map(() => ({ t: '', o: '', z: '' }));
    const mesurer = () => {
      centres = items.map((it) => it.offsetLeft + it.offsetWidth / 2);
      largeur = items[0].offsetWidth || 1;
    };
    const placer = () => {
      attente = null;
      const centre = piste.scrollLeft + piste.clientWidth / 2;
      items.forEach((it, i) => {
        const r = Math.max(-2.5, Math.min(2.5, (centres[i] - centre) / largeur));
        const a = Math.abs(r);
        const t = calme ? '' : `perspective(1200px) rotateY(${(-r * 22).toFixed(2)}deg) translateZ(${(-a * 70).toFixed(1)}px) scale(${(1 - a * 0.06).toFixed(4)})`;
        const o = Math.max(0.35, 1 - a * 0.28).toFixed(3);
        const z = String(10 - Math.round(a * 3));
        const d = derniers[i];
        if (d.t !== t) { it.style.transform = t; d.t = t; }
        if (d.o !== o) { it.style.opacity = o; d.o = o; }
        if (d.z !== z) { it.style.zIndex = z; d.z = z; }
      });
    };
    const demander = () => { if (!attente) attente = requestAnimationFrame(placer); };
    piste.addEventListener('scroll', demander, { passive: true });
    let largeurFenetre = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth === largeurFenetre) return;
      largeurFenetre = window.innerWidth;
      mesurer(); demander();
    });
    // Les boutons visent le centre exact d'un écran : pas de saut quand
    // l'aimantation (scroll-snap) reprend la main.
    const courant = () => {
      const centre = piste.scrollLeft + piste.clientWidth / 2;
      let meilleur = 0;
      centres.forEach((c, i) => { if (Math.abs(c - centre) < Math.abs(centres[meilleur] - centre)) meilleur = i; });
      return meilleur;
    };
    const aller = (i) => {
      const cible = Math.max(0, Math.min(items.length - 1, i));
      piste.scrollTo({ left: centres[cible] - piste.clientWidth / 2, behavior: calme ? 'auto' : 'smooth' });
    };
    document.querySelector('[data-galerie-prec]').addEventListener('click', () => aller(courant() - 1));
    document.querySelector('[data-galerie-suiv]').addEventListener('click', () => aller(courant() + 1));
    piste.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); aller(courant() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); aller(courant() - 1); }
    });
    // Démarre sur le deuxième écran pour montrer qu'il y en a de chaque côté.
    requestAnimationFrame(() => {
      mesurer();
      piste.scrollLeft = centres[1] - piste.clientWidth / 2;
      placer();
    });
  }

  // Titres équilibrés (text-wrap: balance) pour les navigateurs qui ne le
  // font pas encore (Safari avant 17.5, Firefox avant 121) : on cherche la
  // largeur la plus étroite qui garde le même nombre de lignes.
  if (!(window.CSS && CSS.supports('text-wrap', 'balance'))) {
    const titres = [...document.querySelectorAll('.h2, .heros h1, .heros-pro__texte h1, .contenu h1')];
    const equilibrer = () => titres.forEach((h) => {
      h.style.maxWidth = '';
      const large = h.clientWidth, haut = h.clientHeight;
      if (!large || !haut) return;
      let bas = large / 2, hautL = large;
      while (hautL - bas > 4) {
        const m = (bas + hautL) / 2;
        h.style.maxWidth = m + 'px';
        if (h.clientHeight > haut) bas = m; else hautL = m;
      }
      h.style.maxWidth = hautL + 'px';
      if (getComputedStyle(h).textAlign === 'center') { h.style.marginLeft = 'auto'; h.style.marginRight = 'auto'; }
    });
    // Sur iPhone, la barre d'adresse déclenche « resize » au défilement :
    // on ne recalcule que si la largeur change vraiment.
    let attente, largeur = window.innerWidth;
    const relancer = () => {
      if (window.innerWidth === largeur) return;
      largeur = window.innerWidth;
      clearTimeout(attente); attente = setTimeout(equilibrer, 150);
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(equilibrer);
    window.addEventListener('resize', relancer);
  }
})();
