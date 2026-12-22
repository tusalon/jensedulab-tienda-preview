// JENS EDU LAB · comportamiento de la web pública (sin dependencias)
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Barra: se esconde al bajar y vuelve al subir
  var nav = document.getElementById('nav');
  var lastY = window.scrollY, ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY;
    if (reduce || y < 400 || nav.classList.contains('open')) {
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

  // Formulario «Hablemos»: manda los datos a /api/contacto.php (JSON) y muestra el resultado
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
      ['t', 'web', 'name', 'email', 'phone', 'interest', 'message'].forEach(function (k) { body[k] = f[k] ? f[k].value : ''; });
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
})();
