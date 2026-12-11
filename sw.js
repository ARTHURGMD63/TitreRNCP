/* Outsee — service worker
 *
 * Deux objectifs :
 *  1. rendre l'application réellement installable (un manifeste seul ne suffit pas) ;
 *  2. tenir debout sur un réseau faible — on ouvre l'app dans un bar, pas au bureau.
 *
 * Stratégie volontairement simple :
 *  - les fichiers statiques sont servis depuis le cache en priorité (ils sont
 *    versionnés par empreinte, donc une nouvelle version a une nouvelle URL) ;
 *  - les pages passent par le réseau d'abord, avec repli sur le cache puis sur
 *    une page hors-ligne. Jamais de contenu périmé servi silencieusement.
 */

// v2 : refonte Outsee — le logo change sans changer d'URL, l'ancien cache
// doit donc être purgé. v3 : polices hébergées, ajoutées à la coquille.
// v4 : renommage en Outsee, les caches « linkee-… » sont purgés.
// v6 : les pages de l'administration et de l'espace pro ne sont plus mises
// en cache ; changer de version purge celles que la v5 y avait rangées.
const VERSION = 'v6';
const CACHE_COQUILLE = 'outsee-coquille-' + VERSION;
const CACHE_PAGES = 'outsee-pages-' + VERSION;

// Résolu à l'installation : le service worker est servi depuis la racine du projet.
const RACINE = new URL('./', self.location).pathname;

const COQUILLE = [
  RACINE + 'assets/css/style.css',
  RACINE + 'assets/js/app.js',
  // Sans elles, la page hors ligne retombait sur les polices système.
  RACINE + 'assets/fonts/unbounded-latin.woff2',
  RACINE + 'assets/fonts/instrument-sans-latin.woff2',
  RACINE + 'assets/fonts/jetbrains-mono-latin.woff2',
  RACINE + 'Logo.png',
  RACINE + 'manifest.json',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_COQUILLE)
      // Une ressource absente ne doit pas faire échouer toute l'installation.
      .then(cache => Promise.allSettled(COQUILLE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(noms => Promise.all(
        // Les caches « studentlink-… » et « linkee-… » datent d'avant un
        // changement de nom : tous périmés, quelle que soit leur version.
        noms.filter(n => n.startsWith('studentlink-')
                      || n.startsWith('linkee-')
                      || (n.startsWith('outsee-') && !n.endsWith(VERSION)))
            .map(n => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

const estStatique = url =>
  /\.(css|js|png|jpg|jpeg|webp|svg|woff2?)$/i.test(url.pathname);

self.addEventListener('fetch', event => {
  const req = event.request;

  // On ne touche ni aux écritures, ni aux appels d'API, ni aux autres domaines :
  // une inscription ou un scan doit toujours partir sur le réseau réel.
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Ni l'administration, ni l'espace pro, ni les pages de connexion : leur
  // copie resterait lisible hors ligne sur le poste après la déconnexion
  // (audit de décembre 2026, point 1). Le navigateur les charge normalement.
  if (/\/(admin|partenaire|auth)\//.test(url.pathname)) return;

  if (estStatique(url)) {
    // Cache d'abord : l'empreinte ?v= garantit qu'une nouvelle version
    // correspond à une nouvelle entrée, donc jamais de fichier périmé.
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) {
          const copie = res.clone();
          caches.open(CACHE_COQUILLE).then(c => c.put(req, copie));
        }
        return res;
      }))
    );
    return;
  }

  // Pages : réseau d'abord, cache en secours, page hors-ligne en dernier recours.
  event.respondWith(
    fetch(req)
      .then(res => {
        // Une page marquée no-store ne doit pas être gardée, ici non plus.
        if (res.ok && !/no-store/i.test(res.headers.get('Cache-Control') || '')) {
          const copie = res.clone();
          caches.open(CACHE_PAGES).then(c => c.put(req, copie));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match(RACINE + 'hors-ligne.html')))
  );
});
