// Tienda: filtros, ficha y bolsa. Los precios de aquí solo son para mostrar; al pagar los recalcula el servidor.
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var data = JSON.parse($('#shop').textContent), T = JSON.parse($('#shop-t').textContent);
  var P = data.products, KEY = 'jens_bolsa';
  var money = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }); };
  var fill = function (s, v) { return s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? v[k] : m; }); };
  var el = function (tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
  var errText = function (j) { return fill(T['e_' + (j && j.error)] || T.e_general, { name: (j && j.name) || '' }); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Fotos por color y tamaño (misma regla que variant_images en shop.php) ---------- */
  function variantImages(p, c, s) {
    var m = [];
    (p.im || []).forEach(function (v, k) {
      if ((v[1] && v[1] !== c) || (v[2] && v[2] !== s)) return;
      m.push({ url: v[0], color: v[1], rank: (v[1] ? 0 : 2) + (v[2] ? 0 : 1), k: k });
    });
    return m.sort(function (a, b) { return a.rank - b.rank || a.k - b.k; });
  }
  function pict(url, alt) { var n = el('img'); n.src = url; n.alt = alt || ''; return n; }
  // Cambia la foto con un fundido corto: primero se descarga y solo entonces se cambia
  function fadeSwap(box, url, swap) {
    var turn = box.turn = (box.turn || 0) + 1;
    var go = function () {
      if (turn !== box.turn) return;   // ya se eligió otra
      if (reduce) return swap();
      box.classList.add('fading');
      setTimeout(function () { if (turn !== box.turn) return; swap(); box.classList.remove('fading'); }, 140);
    };
    if (!url) return go();
    var pre = new Image(); pre.onload = pre.onerror = go; pre.src = url;
  }
  // Contador: rueda solo las cifras que cambian, desde abajo si sube y desde arriba si baja. El texto sigue siendo el número tal cual
  function roll(node, txt, dir, prev) {
    txt = String(txt);
    var odo = el('span', 'odo'), turn = 0;
    node.textContent = ''; node.appendChild(odo);
    txt.split('').forEach(function (ch, k) {
      var cell = el('span', '', ch);
      odo.appendChild(cell);
      var same = prev !== undefined && prev.charAt(prev.length - txt.length + k) === ch;   // se comparan desde la derecha
      if (!dir || same || reduce || !cell.animate || !/\d/.test(ch)) return;
      cell.animate([{ transform: 'translateY(' + (dir > 0 ? 100 : -100) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 420, delay: turn++ * 45, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
    });
  }
  // Cambia un importe que ya está en la página
  function recount(node, txt) {
    var prev = node.textContent, num = function (s) { return parseFloat(s.replace(/[^0-9.]/g, '')) || 0; };
    if (prev !== txt) roll(node, txt, num(txt) - num(prev), prev);
  }

  /* ---------- Bolsa ---------- */
  function load() {
    try { var a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.filter(function (i) { return i && P[i.p] && i.q > 0; }) : []; } catch (e) { return []; }
  }
  var bag = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch (e) { /* navegación privada */ } render(); }
  function unit(i) {
    var p = P[i.p], u = p.p;
    if (i.c && p.c[i.c]) u += p.c[i.c].x;
    if (i.s && p.s[i.s]) u += p.s[i.s].x;
    if (i.logo) u += p.lx;
    return u;
  }
  function inBag(id, except) { return bag.reduce(function (n, i) { return n + (i.p === id && i !== except ? i.q : 0); }, 0); }
  function add(item) {
    var p = P[item.p];
    if (inBag(item.p) + item.q > p.max) return fill(T.e_agotado, { name: p.n });
    var same = bag.filter(function (i) { return i.p === item.p && i.c === item.c && i.s === item.s && i.logo === item.logo && i.text === item.text && String(i.g || '') === String(item.g || ''); })[0];
    if (same) same.q += item.q; else bag.push(item);
    save();
    return '';
  }

  var dlg = $('#bag'), list = $('#bag-list'), form = $('#bag-form'), berr = $('#bag-err');
  var seen = {}, seenTotal = null, seenN = null;   // lo que se pintó la última vez, para saber hacia dónde rueda cada número
  var itemKey = function (i) { return [i.p, i.c, i.s, i.logo, i.text, i.g || ''].join('|'); };
  function delivery() { var r = form.elements.delivery; return r ? r.value : 'envio'; }
  function render() {
    var n = 0, sub = 0, now = {};
    list.textContent = '';
    bag.forEach(function (i, k) {
      var p = P[i.p], u = unit(i), key = itemKey(i), was = seen[key];
      n += i.q; sub += u * i.q; now[key] = i.q;
      var href = p.u + (i.c || i.s ? '?' + [i.c && 'c=' + i.c, i.s && 's=' + i.s].filter(Boolean).join('&') : '');
      var row = el('div', 'item'), pic = el('a', 'pic'), mid = el('div', 'mid');
      pic.href = href; pic.tabIndex = -1; pic.setAttribute('aria-hidden', 'true');
      var v = variantImages(p, i.c, i.s)[0];
      if (v) { var im = pict(v.url); im.width = 84; im.height = 84; pic.appendChild(im); }
      var name = el('a', 'nm', p.n); name.href = href; mid.appendChild(name);
      var ex = [i.c && p.c[i.c] && p.c[i.c].n, i.s && p.s[i.s] && p.s[i.s].n].concat(p.g.map(function (g) {
        var l = (i.g || []).map(function (k) { return g.o[k]; }).filter(Boolean); return l.length && g.n + ': ' + l.join(', ');
      }), [i.logo && (T.with_logo + (i.logoName ? ': ' + i.logoName : '')), i.text && '«' + i.text + '»']).filter(Boolean);
      if (ex.length) mid.appendChild(el('small', '', ex.join(' · ')));
      var ctl = el('div', 'ctl'), q = el('div', 'qty');
      [[-1, '−', T.less], [0], [1, '+', T.more]].forEach(function (b) {
        if (!b[0]) {
          var o = el('output'); o.setAttribute('aria-label', T.qty);
          roll(o, i.q, was ? i.q - was : 0); q.appendChild(o); return;
        }
        var bt = el('button', '', b[1]); bt.type = 'button'; bt.setAttribute('aria-label', b[2] + ': ' + p.n);
        bt.disabled = b[0] < 0 ? i.q <= p.min : inBag(i.p) >= p.max;
        bt.addEventListener('click', function () {
          i.q += b[0]; save();
          var again = $$('.item', list)[k]; if (!again) return;
          var bs = $$('.qty button', again), t = bs[b[0] < 0 ? 0 : 1];
          (t.disabled ? bs[b[0] < 0 ? 1 : 0] : t).focus();
        });
        q.appendChild(bt);
      });
      var rm = el('button', 'lnk', T.edit_remove); rm.type = 'button'; rm.setAttribute('aria-label', T.edit_remove + ': ' + p.n);
      rm.addEventListener('click', function () { removeAt(k); });
      ctl.appendChild(q); ctl.appendChild(rm); mid.appendChild(ctl);
      var amt = el('b', 'amt'); roll(amt, money(u * i.q), was ? i.q - was : 0);
      row.appendChild(pic); row.appendChild(mid); row.appendChild(amt);
      list.appendChild(row);
    });
    seen = now;
    $$('[data-bag-n]').forEach(function (b) {
      b.textContent = n; b.classList.toggle('on', n > 0);
      if (seenN !== null && seenN !== n && !reduce) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    });
    var open = $('[data-bag-open]'); if (open) open.setAttribute('aria-label', T.bag + ' (' + n + ')');
    seenN = n;
    form.hidden = !n; $('#bag-empty').hidden = !!n; berr.hidden = true;
    var pick = delivery() === 'recogida', ship = pick || bag.every(function (i) { return data.products[i.p] && data.products[i.p].f; }) ? 0 : data.ship, total = sub + (ship || 0);
    $('[data-sub]', form).textContent = money(sub);
    $('[data-ship]', form).textContent = ship === null ? T.to_confirm : ship ? money(ship) : pick ? T.free : T.ship_incl;
    roll($('[data-total]', form), money(total) + ' USD', seenTotal === null ? 0 : total - seenTotal, seenTotal === null ? undefined : money(seenTotal) + ' USD');
    seenTotal = total;
    var pn = $('#pickup-note'); if (pn) pn.hidden = !pick;
  }

  /* Deshacer: el producto quitado vuelve a su sitio durante 5 segundos */
  var undo = $('#undo'), undoT, gone = null;
  function removeAt(k) {
    gone = { item: bag.splice(k, 1)[0], k: k };
    save();
    $('span', undo).textContent = T.removed;
    $('button', undo).textContent = T.undo;
    undo.hidden = false;
    clearTimeout(undoT);
    undoT = setTimeout(hideUndo, 5000);
    $('button', undo).focus();
  }
  function hideUndo() {
    var had = undo.contains(document.activeElement);
    undo.hidden = true; gone = null;
    if (had) $('.x', dlg).focus();
  }
  $('button', undo).addEventListener('click', function () {
    if (!gone) return;
    var g = gone; hideUndo();
    var p = P[g.item.p];
    if (inBag(g.item.p) + g.item.q > p.max) return;
    var same = bag.filter(function (i) { return itemKey(i) === itemKey(g.item); })[0];
    if (same) same.q += g.item.q; else bag.splice(g.k, 0, g.item);
    save();
    $('.x', dlg).focus();
  });

  function openBag() { if (!dlg.open) { dlg.style.transform = ''; dlg.showModal(); } document.documentElement.classList.add('menu-open'); }
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('menu-open'); clearTimeout(undoT); undo.hidden = true; gone = null; });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-bag-close]')) dlg.close(); });
  $$('[data-bag-open]').forEach(function (b) { b.addEventListener('click', openBag); });
  form.addEventListener('change', render);
  window.addEventListener('storage', function (e) { if (e.key === KEY) { bag = load(); render(); } });

  /* En el móvil la hoja se cierra arrastrando el asa o la cabecera; la lista conserva su propio scroll */
  var from = null, dy = 0;
  [$('.grab', dlg), $('header', dlg)].forEach(function (h) {
    h.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button') || window.innerWidth >= 700) return;
      from = e.clientY; dy = 0; dlg.classList.add('dragging');
      h.setPointerCapture(e.pointerId);
    });
    h.addEventListener('pointermove', function (e) {
      if (from === null) return;
      dy = Math.max(0, e.clientY - from);
      dlg.style.transform = 'translateY(' + dy + 'px)';
    });
    var end = function () {
      if (from === null) return;
      from = null; dlg.classList.remove('dragging');
      if (dy > 90) dlg.close();
      dlg.style.transform = '';
    };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
  });

  /* Al añadir: el botón confirma con ✓, saltan unas perlas, la foto vuela a la bolsa y después se abre */
  var EASE = 'cubic-bezier(.23,1,.32,1)', bagBtn = $('[data-bag-open]'), bar = $('#nav');
  function middle(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function inView(n) { var r = n.getBoundingClientRect(); return r.width && r.bottom > 120 && r.top < window.innerHeight - 120; }
  function tick(btn) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path'), label = btn.textContent;
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'tick'); svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M5 12.500l4.500 4.500L19 7.500'); path.setAttribute('pathLength', '1'); svg.appendChild(path);
    btn.textContent = ''; btn.appendChild(svg); btn.appendChild(document.createTextNode(T.added_short)); btn.classList.add('done');
    setTimeout(function () { btn.textContent = label; btn.classList.remove('done'); }, 1700);
  }
  function burst(from) {
    for (var k = 0; k < 14; k++) {
      var dot = el('i', 'perla'), a = Math.PI * 2 * k / 14 + Math.random() * .4, far = 46 + Math.random() * 46, size = 7 + Math.random() * 6;
      dot.style.left = (from.x - size / 2) + 'px'; dot.style.top = (from.y - size / 2) + 'px'; dot.style.width = dot.style.height = size + 'px';
      document.body.appendChild(dot);
      dot.animate([{ transform: 'none', opacity: 1, easing: EASE }, { opacity: 1, offset: .55 },
        { transform: 'translate(' + Math.cos(a) * far + 'px,' + (Math.sin(a) * far * .7 - 18) + 'px) scale(.35)', opacity: 0 }], { duration: 850 }).onfinish = dot.remove.bind(dot);
    }
  }
  function fly(url, from) {
    if (!url || !bagBtn) return;
    // Si la barra estaba escondida, vuelve: la foto tiene que llegar a algún sitio visible
    var hidden = bar.classList.contains('hide'), b = bagBtn.getBoundingClientRect(), n = bar.getBoundingClientRect();
    bar.classList.remove('hide');
    var to = { x: b.left + b.width / 2, y: (hidden ? 0 : n.top) + (b.top - n.top) + b.height / 2 };
    var img = pict(url); img.className = 'fly';
    img.style.left = (from.x - 44) + 'px'; img.style.top = (from.y - 44) + 'px';
    document.body.appendChild(img);
    var dx = to.x - from.x, dy = to.y - from.y;
    img.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'translate(0,-14px) scale(1.1)', opacity: 1, offset: .18 },
      { transform: 'translate(' + dx * .45 + 'px,' + (dy * .55 - 60) + 'px) scale(.85)', opacity: 1, offset: .55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.2)', opacity: .5 }], { duration: 760, easing: 'cubic-bezier(.45,0,.35,1)' })
      .onfinish = function () {
        img.remove();
        $$('[data-bag-n]').forEach(function (x) { x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); });
      };
  }
  function celebrate(btn, photo) {
    if (reduce || !document.body.animate) return openBag();
    var at = middle(btn.getBoundingClientRect());
    var img = photo && inView(photo) ? photo : null;
    fly(photo && photo.getAttribute('src'), img ? middle(img.getBoundingClientRect()) : at);
    tick(btn); burst(at);
    setTimeout(openBag, 900);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = $('button[type=submit]', form); if (!b || b.disabled) return;
    var lab = $('span', b), label = lab.textContent; b.disabled = true; lab.textContent = T.working; berr.hidden = true;
    fetch('/api/pedido.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      t: T.tok, delivery: delivery(), note: form.elements.note.value,
      items: bag.map(function (i) { return { p: i.p, c: i.c, s: i.s, q: i.q, g: i.g, logo: i.logo, text: i.text }; }) }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.url && /^https:\/\/checkout\.stripe\.com\//.test(j.url)) { window.location.href = j.url; return; }
        throw j;
      })
      .catch(function (j) { b.disabled = false; lab.textContent = label; berr.textContent = errText(j); berr.hidden = false; berr.scrollIntoView({ block: 'nearest' }); });
  });
  // Si la clienta vuelve atrás desde Stripe, el botón tiene que estar listo otra vez; si no, basta con releer la bolsa
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    var b = $('button[type=submit]', form);
    if (b.disabled) return window.location.reload();
    bag = load(); render();
  });

  // Pedido hecho: se vacía la bolsa una sola vez por pedido
  var done = $('[data-clear-bag]');
  if (done) {
    var tk = done.getAttribute('data-clear-bag');
    try { if (localStorage.getItem(KEY + '_ok') !== tk) { localStorage.setItem(KEY + '_ok', tk); bag = []; save(); } } catch (e) { /* nada que vaciar */ }
  }

  var toastT, toast = $('#toast');
  function say(txt) { toast.textContent = txt; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('on'); }, 2600); }
  $$('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.classList.contains('done')) return;
      var id = +b.getAttribute('data-add'), er = add({ p: id, c: 0, s: 0, q: P[id].min, logo: '', text: '' });
      if (er) say(er); else { toast.textContent = T.added; celebrate(b, $('.stage img', b.closest('.card'))); }
    });
  });

  /* ---------- Colores en el catálogo: cambian la foto de la tarjeta y el enlace ---------- */
  $$('.card .dots').forEach(function (dots) {
    var card = dots.closest('.card'), p = P[card.getAttribute('data-id')], stage = $('.stage', card);
    var links = $$('a[href]', card), base = links.map(function (a) { return a.getAttribute('href').split('?')[0]; });
    dots.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dot]'); if (!b) return;
      var c = +b.getAttribute('data-dot'), size = +(Object.keys(p.s)[0] || 0);
      $$('[data-dot]', dots).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      links.forEach(function (a, i) { a.setAttribute('href', base[i] + '?c=' + c); });
      var v = variantImages(p, c, size)[0] || (p.im[0] && { url: p.im[0][0] });
      var old = $('img', stage);
      if (!v || !old || old.getAttribute('src') === v.url) return;
      fadeSwap(stage, v.url, function () { old.src = v.url; });
    });
  });

  /* ---------- Filtros: una pastilla de plata se desliza hasta la categoría elegida ---------- */
  var filters = $('#filters');
  if (filters) {
    var pill = el('span', 'pill'); pill.setAttribute('aria-hidden', 'true');
    filters.insertBefore(pill, filters.firstChild); filters.classList.add('has-pill');
    var place = function (slide) {
      var a = $('[aria-current]', filters); if (!a) return;
      pill.classList.toggle('slide', !!slide && !reduce);
      pill.style.width = a.offsetWidth + 'px'; pill.style.height = a.offsetHeight + 'px';
      pill.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
    };
    place();
    window.addEventListener('resize', function () { place(); });
    if (document.fonts) document.fonts.ready.then(function () { place(); });
  }
  if (filters) filters.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    var c = a.getAttribute('data-cat');
    $$('a', filters).forEach(function (x) { if (x === a) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    $$('#grid .card').forEach(function (k) { k.hidden = c !== '' && k.getAttribute('data-cat') !== c; k.classList.add('on'); });
    history.replaceState(null, '', location.pathname + (c ? '?cat=' + c : '') + '#productos');
    place(true);
  });

  /* ---------- Subir un archivo (logo o foto de referencia) ---------- */
  // say(texto) enseña el error, '' lo quita; changed({ key, name }) avisa de lo elegido
  function uploader(drop, say, changed) {
    var file = $('input[type=file]', drop), pick = $('label', drop), ok = $('.drop-ok', drop), img = $('.prev img', drop), lab = $('span', pick), base = lab.textContent, me = { busy: false };
    me.reset = function () { file.value = ''; ok.hidden = true; pick.hidden = false; lab.textContent = base; img.hidden = true; changed({ key: '', name: '' }); };
    $('.lnk', drop).addEventListener('click', function () { me.reset(); file.focus(); });
    file.addEventListener('change', function () {
      var f = file.files[0]; if (!f || me.busy) return;
      if (f.size > 10485760) { me.reset(); say(T.e_peso); return; }
      me.busy = true; lab.textContent = T.logo_up; say('');
      var fd = new FormData(); fd.append('t', T.tok); fd.append('logo', f);
      fetch('/api/logo.php', { method: 'POST', body: fd })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.key) throw j;
          $('b', ok).textContent = f.name; pick.hidden = true; ok.hidden = false;
          if (/^image\//.test(f.type)) { var rd = new FileReader(); rd.onload = function () { img.src = rd.result; img.hidden = false; }; rd.readAsDataURL(f); }
          changed({ key: j.key, name: f.name.slice(0, 60) });
        })
        .catch(function (j) { me.reset(); say(errText(j)); })
        .then(function () { me.busy = false; });
    });
    return me;
  }
  var cform = $('#cform'), refBox = $('#ref-drop');
  if (cform && refBox) {
    var refErr = $('#ref-err'), ref = uploader(refBox, function (m) { refErr.textContent = m; refErr.hidden = !m; }, function (l) { cform.elements.ref.value = l.key; });
    cform.addEventListener('reset', function () { ref.reset(); });
    // Con el archivo a medio subir, el mensaje saldría sin él
    cform.addEventListener('submit', function (e) { if (ref.busy) { e.preventDefault(); e.stopImmediatePropagation(); refErr.textContent = T.logo_up; refErr.hidden = false; } }, true);
    var day = new Date(); day.setMinutes(day.getMinutes() - day.getTimezoneOffset());
    cform.elements.date.min = day.toISOString().slice(0, 10);
  }

  /* ---------- Ficha ---------- */
  var gal = $('#gal'), thumbs = $('#thumbs');
  var currentThumbs = function () { return $$('[data-foto]', thumbs); };
  if (gal) {
    thumbs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-foto]'); if (b) gal.scrollTo({ left: gal.clientWidth * +b.getAttribute('data-foto') });
    });
    gal.addEventListener('scroll', function () {
      var k = Math.round(gal.scrollLeft / gal.clientWidth);
      currentThumbs().forEach(function (b, i) { if (i === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }, { passive: true });
  }
  var buy = $('#buy');
  if (buy) {
    var id = +buy.getAttribute('data-id'), p = P[id], qin = $('#qty'), berr2 = $('#buy-err'), logo = { key: '', name: '' };
    var val = function (n) { var r = $('input[name=' + n + ']:checked', buy); return r ? +r.value : 0; };
    var item = function () { return { p: id, c: val('c'), s: val('s'), q: Math.max(1, parseInt(qin ? qin.value : 1, 10) || 1), g: $$('[data-group] :checked', buy).map(function (r) { return r.value; }), logo: logo.key, logoName: logo.name, text: buy.elements.text ? buy.elements.text.value.trim().replace(/\s+/g, ' ') : '' }; };

    // La dirección manda al abrir (también en la copia sin servidor)
    var qs = new URLSearchParams(location.search);
    ['c', 's'].forEach(function (n) {
      var r = qs.get(n) && $('input[name=' + n + '][value="' + (+qs.get(n)) + '"]', buy); if (r) r.checked = true;
    });

    var shownKey = (p.im ? variantImages(p, val('c'), val('s')) : []).map(function (v) { return v.url; }).join(' ');
    var serverKey = $$('img', gal).map(function (i) { return i.getAttribute('src'); }).join(' ');
    if (serverKey) shownKey = serverKey;
    var gallery = function () {
      var list = variantImages(p, val('c'), val('s')), key = list.map(function (v) { return v.url; }).join(' ');
      if (key === shownKey) return;
      shownKey = key;
      fadeSwap(gal, list[0] && list[0].url, function () {
        gal.textContent = ''; thumbs.textContent = '';
        (list.length ? list : [null]).forEach(function (v, k) {
          var st = el('div', 'stage');
          if (v) st.appendChild(pict(v.url, p.n)); else st.appendChild($('#blank').content.cloneNode(true));
          gal.appendChild(st);
          if (list.length > 1) {
            var b = el('button'); b.type = 'button'; b.setAttribute('data-foto', k); b.setAttribute('aria-label', fill(T.photo_n, { n: k + 1 }));
            if (!k) b.setAttribute('aria-current', 'true');
            b.appendChild(pict(v.url)); thumbs.appendChild(b);
          }
        });
        thumbs.hidden = list.length < 2;
        gal.scrollLeft = 0;
      });
    };
    var swatch = function (hex) {
      var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), c = document.createElementNS(ns, 'circle');
      s.setAttribute('class', 'sw'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true');
      c.setAttribute('cx', 10); c.setAttribute('cy', 10); c.setAttribute('r', 9.5); c.setAttribute('fill', /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#d9dadc');
      s.appendChild(c); return s;
    };
    // Miniaturas de color (cambian con el tamaño) y precio de cada tamaño
    var options = function () {
      var c = val('c'), s = val('s');
      $$('input[name=c]', buy).forEach(function (r) {
        var cid = +r.value, box = r.parentNode, chip = $('.chip', box);
        var v = variantImages(p, cid, s).filter(function (x) { return x.color === cid; })[0];
        var old = $('img', chip);
        if (v) { if (!old || old.getAttribute('src') !== v.url) { chip.textContent = ''; chip.appendChild(pict(v.url)); } }
        else if (old || !chip.firstChild) { chip.textContent = ''; chip.appendChild(swatch($('.nom', box).getAttribute('data-hex'))); }
      });
      $$('input[name=s]', buy).forEach(function (r) {
        var sp = $('[data-size-price]', r.parentNode);
        if (sp) sp.textContent = money(p.p + (c && p.c[c] ? p.c[c].x : 0) + p.s[r.value].x);
      });
    };
    var sync = function () {
      var it = item(), one = unit({ p: id, c: it.c, s: it.s }), old = $('[data-old]');
      recount($('[data-price]'), money(one));
      old.hidden = !(+old.getAttribute('data-old') > one);
      recount($('[data-tot]', buy), money(unit(it) * it.q));
    };
    var address = function () {
      var u = new URLSearchParams(location.search), it = item();
      if (it.c) u.set('c', it.c);
      if (it.s) u.set('s', it.s);
      var q = u.toString();
      history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
      var lang = $('.links .lang');
      if (lang) { u.set('lang', lang.getAttribute('hreflang')); lang.setAttribute('href', lang.getAttribute('href').split('?')[0] + '?' + u.toString()); }
    };
    var pickVariant = function () { gallery(); options(); sync(); };
    // «Elige 4»: lleva la cuenta y, al completar el grupo, apaga lo que queda sin elegir
    var groups = $$('[data-group]', buy);
    var tally = function () {
      groups.forEach(function (f, k) {
        var q = p.g[k].q, n = $$(':checked', f).length;
        $('.cnt', f).textContent = q > 1 ? fill(T.pick_of, { k: n, n: q }) : '';
        $$('input[type=checkbox]', f).forEach(function (r) { r.disabled = n >= q && !r.checked; });
      });
    };
    tally();
    window.addEventListener('pageshow', tally);   // al volver atrás el navegador puede recuperar las casillas marcadas
    var fail = function (txt, focus) { berr2.textContent = txt; berr2.hidden = !txt; if (txt && focus) focus.focus(); };
    buy.addEventListener('input', sync);
    buy.addEventListener('change', function (e) {
      fail(''); tally();
      if (e.target.name === 'c' || e.target.name === 's') { pickVariant(); address(); } else sync();
    });
    $$('[data-q]', buy).forEach(function (b) { b.addEventListener('click', function () {
      qin.value = Math.min(p.max, Math.max(p.min, (parseInt(qin.value, 10) || p.min) + +b.getAttribute('data-q'))); sync();
    }); });
    if (qin) qin.addEventListener('blur', function () { qin.value = Math.min(p.max, Math.max(p.min, parseInt(qin.value, 10) || p.min)); sync(); });

    var file = $('#logo'), up = file && uploader($('#drop'), function (m) { fail(m); }, function (l) { logo = l; sync(); });
    buy.addEventListener('submit', function (e) {
      e.preventDefault();
      var go = $('button[type=submit]', buy);
      if ((up && up.busy) || go.classList.contains('done')) return;
      var it = item();
      if (Object.keys(p.c).length && !it.c) return fail(fill(T.e_opcion, { name: T.color }), $('input[name=c]', buy));
      if (Object.keys(p.s).length && !it.s) return fail(fill(T.e_opcion, { name: p.sn || T.size }), $('input[name=s]', buy));
      for (var k = 0; k < groups.length; k++) {
        if ($$(':checked', groups[k]).length !== p.g[k].q) return fail(fill(T.e_elige, { n: p.g[k].q, name: p.g[k].n }), $('input:not(:checked)', groups[k]));
      }
      if (p.l === 2 && !it.logo) return fail(fill(T.e_logo, { name: p.n }), file);
      if (it.q < p.min) return fail(fill(T.min_qty, { n: p.min }), qin);
      var er = add(it);
      if (er) return fail(er, qin);
      fail(''); toast.textContent = T.added; celebrate(go, $$('img', gal)[Math.round(gal.scrollLeft / (gal.clientWidth || 1))]);
    });
    pickVariant();
    if (qs.get('c') || qs.get('s')) address();   // que el enlace al otro idioma lleve la misma elección
  }

  render();
  if (/[?&]bolsa=1/.test(location.search)) { history.replaceState(null, '', location.pathname); if (bag.length) openBag(); }
})();
