// JENS EDU LAB · comportamiento de la web pública (sin dependencias)
(function () {
  'use strict';
  var me = document.currentScript;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  // Barra: se esconde al bajar y vuelve al subir. En la app instalada se queda, con su «Regresar»
  var nav = document.getElementById('nav');
  var lastY = window.scrollY, ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY;
    if (reduce || standalone || y < 400 || nav.classList.contains('open')) {
      nav.classList.remove('hide'); lastY = y;
    } else if (Math.abs(y - lastY) > 8) {   // si el dedo frena, la barra se queda como está
      nav.classList.toggle('hide', y > lastY); lastY = y;
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
  }, { passive: true });

  // Menú móvil
  var burger = document.getElementById('burger');
  var links = document.getElementById('links');
  if (burger && links) {
    burger.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (nav) nav.classList.toggle('open', open);
      document.documentElement.classList.toggle('menu-open', open);
    });
    var closeMenu = function () {
      links.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      if (nav) nav.classList.remove('open');
      document.documentElement.classList.remove('menu-open');
    };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) { closeMenu(); burger.focus(); }
    });
    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        closeMenu();
      }
    });
  }

  // Titulares: cada palabra en su máscara para que suba una a una
  var wi = 0;
  function splitNode(node) {
    [].slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (part) {
          if (part === '') return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var w = document.createElement('span'); w.className = 'w';
          var i = document.createElement('span'); i.textContent = part; i.style.setProperty('--i', wi++);
          w.appendChild(i); frag.appendChild(w);
        });
        node.replaceChild(frag, n);
      } else if (n.nodeType === 1) splitNode(n);
    });
  }
  document.querySelectorAll('.split').forEach(function (h) {
    wi = 0;
    if (!reduce) splitNode(h);
    h.classList.add('ready');
    if (h.classList.contains('hero-title')) {
      window.setTimeout(function () { h.classList.add('on'); }, 150);
    }
  });

  // Aparición al bajar (texto, fotos, titulares)
  var targets = document.querySelectorAll('.rv, .reveal-img, .split:not(.hero-title)');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('on');
        [].forEach.call(e.target.querySelectorAll('.reveal-img'), function (r) { r.classList.add('on'); });
        io.unobserve(e.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    // Una foto recortada por clip-path no cuenta como visible: se observa su contenedor
    targets.forEach(function (el) { io.observe(el.classList.contains('reveal-img') ? el.parentElement : el); });
  } else {
    targets.forEach(function (el) { el.classList.add('on'); });
  }

  // Botones magnéticos: se acercan un poco al cursor
  if (finePointer && !reduce) {
    document.querySelectorAll('.magnetic').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1) + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }

  // Formulario de contacto: manda los datos a /api/contacto.php (JSON) y muestra el resultado
  var cform = document.getElementById('cform');
  if (cform) {
    var fmsg = document.getElementById('fmsg');
    var show = function (txt, ok) { fmsg.textContent = txt; fmsg.className = 'fmsg ' + (ok ? 'ok' : 'bad'); fmsg.hidden = false; };
    cform.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!cform.checkValidity()) { cform.reportValidity(); return; }
      var btn = cform.querySelector('button[type=submit]');
      var label = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = btn.getAttribute('data-sending');
      fmsg.hidden = true;
      var f = cform.elements, body = {};
      ['t', 'web', 'name', 'email', 'phone', 'interest', 'message', 'qty', 'date', 'ref'].forEach(function (k) { body[k] = f[k] ? f[k].value : ''; });
      fetch('/api/contacto.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (x) {
          if (x.j && x.j.ok) { cform.reset(); show(fmsg.getAttribute('data-ok'), true); }
          else if (x.j && x.j.error === 'recarga') show(fmsg.getAttribute('data-old'), false);
          else if (x.j && x.j.error === 'limite') show(fmsg.getAttribute('data-limit'), false);
          else if (x.s === 429) show(fmsg.getAttribute('data-wait'), false);
          else show(fmsg.getAttribute('data-err'), false);
        })
        .catch(function () { show(fmsg.getAttribute('data-err'), false); })
        .then(function () { btn.disabled = false; btn.innerHTML = label; });
    });
  }

  // Modo claro u oscuro
  var theme = document.getElementById('theme');
  if (theme && window.jensTema) {
    var label = function () { theme.setAttribute('aria-label', theme.getAttribute(document.documentElement.getAttribute('data-theme') === 'dark' ? 'data-light' : 'data-dark')); };
    theme.addEventListener('click', function () {
      window.jensTema(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
      label();
    });
    new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    label();
  }

  // Perlas, cinta y producto estrella: solo se mueven mientras se ven en pantalla (ahorra batería)
  if (!reduce && 'IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('live', e.isIntersecting); }); });
    document.querySelectorAll('.cosmos, .cinta, .star').forEach(function (el) { seen.observe(el); });
  }

  // Video de portada: se mueve solo mientras se ve; con «reducir movimiento» espera a que lo toquen
  var reel = document.querySelector('.reel video');
  if (reel) {
    var reelBtn = reel.closest('.reel').querySelector('.reel-btn'), wanted = !reduce, inView = false;
    var paint = function () { reelBtn.classList.toggle('playing', !reel.paused); reelBtn.setAttribute('aria-label', reelBtn.getAttribute(reel.paused ? 'data-play' : 'data-pause')); };
    var sync = function () {
      if (!wanted || !inView) { reel.pause(); return; }
      var started = reel.play();
      if (started) started.catch(function () {});   // ahorro de batería del teléfono: queda la imagen fija
    };
    reel.addEventListener('play', paint);
    reel.addEventListener('pause', paint);
    reelBtn.addEventListener('click', function () { wanted = reel.paused; inView = true; sync(); });
    reelBtn.hidden = false;
    paint();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; sync(); }).observe(reel);
    else { inView = true; sync(); }
  }

  // Producto estrella: pasa solo por sus colores
  var cycle = document.querySelector('.stage.cycle');
  if (cycle && !reduce) {
    var shots = cycle.querySelectorAll('img'), pips = cycle.querySelectorAll('.turns i'), at = 0, star = cycle.closest('.star');
    window.setInterval(function () {
      var next = (at + 1) % shots.length;
      if (document.hidden || !star.classList.contains('live') || (finePointer && star.matches(':hover')) || !shots[next].complete) return;
      shots[at].classList.remove('on'); pips[at].classList.remove('on');
      at = next;
      shots[at].classList.add('on'); pips[at].classList.add('on');
    }, 3200);
  }

  // «Instalar app»: solo si el navegador lo permite; en iPhone, una nota de cómo hacerlo. Nunca salta solo.
  var installs = [].slice.call(document.querySelectorAll('[data-install]')), deferred = null;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var show2 = function (on) { installs.forEach(function (b) { b.hidden = !on; }); };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; show2(true); });
  window.addEventListener('appinstalled', function () { deferred = null; show2(false); });
  if (ios && !standalone) show2(true);
  installs.forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (deferred) { deferred.prompt(); deferred = null; show2(false); return; }
      var note = b.parentNode.querySelector('[data-ios-note]');
      if (note) note.hidden = !note.hidden;
    });
  });

  // Service worker: su dirección sale de la de este archivo, así funciona también dentro de una carpeta
  if ('serviceWorker' in navigator && me) {
    var first = !navigator.serviceWorker.controller;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(new URL('../sw.js', me.src).href).then(function () {
        if (!first) return;
        // En la primera visita el trabajador aún no vigilaba: se le pide que guarde esta misma página
        navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage({ save: location.href }); });
      }).catch(function () { /* sin service worker la tienda funciona igual */ });
    });
  }
})();
