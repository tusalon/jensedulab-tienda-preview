// Trabajador de la app instalable. El HTML lleva un token de formulario que caduca a las 24 h: primero la red.
// Nunca se guarda nada de /api/, /admin/ ni pedido.php. Las rutas salen de la carpeta donde está este archivo.
'use strict';
var PREFIX = 'jens-tienda-', VERSION = PREFIX + 'v4';
var CORE = VERSION + '-core', PAGES = VERSION + '-pages', FILES = VERSION + '-files';
var ROOT = new URL(self.registration.scope);
var OFFLINE = new URL('offline.html', ROOT).href;
var PRIVATE = /^(api|admin)(\/|$)|^pedido\.php|^sw\.js/;

/** Ruta dentro de la tienda, o null si no es nuestra o es privada. */
function rel(url) {
  var u = new URL(url);
  if (u.origin !== ROOT.origin || u.pathname.indexOf(ROOT.pathname) !== 0) return null;
  var r = u.pathname.slice(ROOT.pathname.length);
  return PRIVATE.test(r) ? null : r;
}
/** Archivos que no cambian bajo la misma dirección: llevan ?v= o son fotos subidas. */
function fixed(url) {
  var r = rel(url);
  return r !== null && (/^uploads\//.test(r) || (/^assets\//.test(r) && new URL(url).searchParams.has('v')));
}
function good(res) { return res && res.status === 200 && res.type === 'basic' && !res.redirected && !/no-store/.test(res.headers.get('Cache-Control') || ''); }
function put(name, request, res, max) {
  return caches.open(name).then(function (c) {
    return c.put(request, res).then(function () {
      return max && c.keys().then(function (keys) {
        return Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map(function (k) { return c.delete(k); }));
      });
    });
  });
}
/** Los estilos, guiones y fotos que nombra una página. */
function assetsOf(html, base) {
  var out = [], m, re = /(?:href|src)="([^"]*(?:assets|uploads)\/[^"]*)"/g;
  while ((m = re.exec(html))) out.push(new URL(m[1].replace(/&amp;/g, '&').split('#')[0], base).href);
  return out;
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CORE).then(function (c) {
    return fetch(OFFLINE, { cache: 'reload' }).then(function (res) {
      if (!res.ok) throw new Error('sin página de sin conexión');
      return res.clone().text().then(function (html) {
        return c.put(OFFLINE, res).then(function () { return c.addAll(assetsOf(html, OFFLINE).concat(['assets/stars.svg', 'assets/pearls.svg'].map(function (f) { return new URL(f, ROOT).href; }))); });
      });
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n.indexOf(PREFIX) === 0 && n.indexOf(VERSION + '-') !== 0; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || rel(req.url) === null) return;
  if (req.headers.has('range') || /\.mp4(\?|$)/.test(req.url)) return;   // los videos se piden por trozos: van directos a la red
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      if (good(res)) e.waitUntil(put(PAGES, req.url, res.clone(), 30));
      return res;
    }).catch(function () {
      return caches.match(req.url, { cacheName: PAGES })
        .then(function (hit) { return hit || caches.match(req.url, { cacheName: PAGES, ignoreSearch: !/[?&]lang=/.test(req.url) }); })
        .then(function (hit) { return hit || caches.match(OFFLINE); });
    }));
    return;
  }
  if (fixed(req.url)) {
    e.respondWith(caches.match(req.url).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (good(res)) e.waitUntil(put(FILES, req.url, res.clone(), 80));
        return res;
      });
    }));
    return;
  }
  e.respondWith(fetch(req).catch(function () { return caches.match(req).then(function (hit) { return hit || Response.error(); }); }));
});

// Primera visita: la página ya abierta pide que la guarden, con sus estilos y fotos
self.addEventListener('message', function (e) {
  var url = e.data && e.data.save;
  if (typeof url !== 'string' || rel(url) === null) return;
  url = url.split('#')[0];
  e.waitUntil(fetch(url).then(function (res) {
    if (!good(res)) return;
    return res.clone().text().then(function (html) {
      return put(PAGES, url, res, 30).then(function () {
        return Promise.all(assetsOf(html, url).filter(fixed).map(function (a) {
          return fetch(a).then(function (r) { if (good(r)) return put(FILES, a, r, 80); });
        }));
      });
    });
  }).catch(function () { /* sin red no hay nada que guardar */ }));
});
