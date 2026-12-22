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
    var same = bag.filter(function (i) { return i.p === item.p && i.c === item.c && i.s === item.s && i.logo === item.logo && i.text === item.text; })[0];
    if (same) same.q += item.q; else bag.push(item);
    save();
    return '';
  }

  var dlg = $('#bag'), list = $('#bag-list'), form = $('#bag-form'), berr = $('#bag-err');
  function delivery() { var r = form.elements.delivery; return r ? r.value : 'envio'; }
  function render() {
    var n = 0, sub = 0;
    list.textContent = '';
    bag.forEach(function (i, k) {
      var p = P[i.p], u = unit(i);
      n += i.q; sub += u * i.q;
      var row = el('div', 'item'), pic = el('a', 'pic'), mid = el('div', 'mid');
      pic.href = p.u; pic.tabIndex = -1; pic.setAttribute('aria-hidden', 'true');
      if (p.i) { var im = el('img'); im.src = p.i; im.alt = ''; im.width = 84; im.height = 84; pic.appendChild(im); }
      var name = el('a', 'nm', p.n); name.href = p.u; mid.appendChild(name);
      var ex = [i.c && p.c[i.c] && p.c[i.c].n, i.s && p.s[i.s] && p.s[i.s].n, i.logo && (T.with_logo + (i.logoName ? ': ' + i.logoName : '')), i.text && '«' + i.text + '»'].filter(Boolean);
      if (ex.length) mid.appendChild(el('small', '', ex.join(' · ')));
      var ctl = el('div', 'ctl'), q = el('div', 'qty');
      [[-1, '−', T.less], [0], [1, '+', T.more]].forEach(function (b) {
        if (!b[0]) { var o = el('output', '', i.q); o.setAttribute('aria-label', T.qty); q.appendChild(o); return; }
        var bt = el('button', '', b[1]); bt.type = 'button'; bt.setAttribute('aria-label', b[2] + ': ' + p.n);
        bt.disabled = b[0] < 0 ? i.q <= p.min : inBag(i.p) >= p.max;
        bt.addEventListener('click', function () { i.q += b[0]; save(); var again = $$('.item', list)[k]; if (again) $$('.qty button', again)[b[0] < 0 ? 0 : 1].focus(); });
        q.appendChild(bt);
      });
      var rm = el('button', 'lnk', T.edit_remove); rm.type = 'button'; rm.setAttribute('aria-label', T.edit_remove + ': ' + p.n);
      rm.addEventListener('click', function () { bag.splice(k, 1); save(); $('.x', dlg).focus(); });
      ctl.appendChild(q); ctl.appendChild(rm); mid.appendChild(ctl);
      row.appendChild(pic); row.appendChild(mid); row.appendChild(el('b', 'amt', money(u * i.q)));
      list.appendChild(row);
    });
    $$('[data-bag-n]').forEach(function (b) { b.textContent = n; b.classList.toggle('on', n > 0); });
    form.hidden = !n; $('#bag-empty').hidden = !!n; berr.hidden = true;
    var pick = delivery() === 'recogida', ship = pick ? 0 : data.ship;
    $('[data-sub]', form).textContent = money(sub);
    $('[data-ship]', form).textContent = ship === null ? T.to_confirm : ship ? money(ship) : T.free;
    $('[data-total]', form).textContent = money(sub + (ship || 0)) + ' USD';
    var pn = $('#pickup-note'); if (pn) pn.hidden = !pick;
  }
  function openBag() { if (!dlg.open) dlg.showModal(); document.documentElement.classList.add('menu-open'); }
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('menu-open'); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-bag-close]')) dlg.close(); });
  $$('[data-bag-open]').forEach(function (b) { b.addEventListener('click', openBag); });
  form.addEventListener('change', render);
  window.addEventListener('storage', function (e) { if (e.key === KEY) { bag = load(); render(); } });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = $('button[type=submit]', form); if (!b || b.disabled) return;
    var label = b.textContent; b.disabled = true; b.textContent = T.working; berr.hidden = true;
    fetch('/api/pedido.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      t: T.tok, delivery: delivery(), note: form.elements.note.value,
      items: bag.map(function (i) { return { p: i.p, c: i.c, s: i.s, q: i.q, logo: i.logo, text: i.text }; }) }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.url && /^(https:\/\/checkout\.stripe\.com\/|\/pedido\.php\?t=)/.test(j.url)) { window.location.href = j.url; return; }
        throw j;
      })
      .catch(function (j) { b.disabled = false; b.textContent = label; berr.textContent = errText(j); berr.hidden = false; });
  });
  // Si la clienta vuelve atrás desde Stripe, el botón tiene que estar listo otra vez
  window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });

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
      var id = +b.getAttribute('data-add'), er = add({ p: id, c: 0, s: 0, q: P[id].min, logo: '', text: '' });
      if (er) say(er); else { say(T.added); openBag(); }
    });
  });

  /* ---------- Filtros ---------- */
  var filters = $('#filters');
  if (filters) filters.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    var c = a.getAttribute('data-cat');
    $$('a', filters).forEach(function (x) { if (x === a) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    $$('#grid .card').forEach(function (k) { k.hidden = c !== '' && k.getAttribute('data-cat') !== c; k.classList.add('on'); });
    history.replaceState(null, '', location.pathname + (c ? '?cat=' + c : '') + '#productos');
  });

  /* ---------- Ficha ---------- */
  var gal = $('#gal');
  if (gal) {
    var th = $$('[data-foto]');
    th.forEach(function (b, i) { b.addEventListener('click', function () { gal.scrollTo({ left: gal.clientWidth * i }); }); });
    gal.addEventListener('scroll', function () {
      var k = Math.round(gal.scrollLeft / gal.clientWidth);
      th.forEach(function (b, i) { if (i === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }, { passive: true });
  }
  var buy = $('#buy');
  if (buy) {
    var id = +buy.getAttribute('data-id'), p = P[id], qin = $('#qty'), berr2 = $('#buy-err'), logo = { key: '', name: '' }, busy = false;
    var val = function (n) { var r = $('input[name=' + n + ']:checked', buy); return r ? +r.value : 0; };
    var item = function () { return { p: id, c: val('c'), s: val('s'), q: Math.max(1, parseInt(qin ? qin.value : 1, 10) || 1), logo: logo.key, logoName: logo.name, text: buy.elements.text ? buy.elements.text.value.trim().replace(/\s+/g, ' ') : '' }; };
    var sync = function () {
      var it = item(), c = $('input[name=c]:checked', buy), o = $('[data-pick=c]', buy);
      if (o) o.textContent = c ? c.getAttribute('data-label') : '';
      $('[data-tot]', buy).textContent = money(unit(it) * it.q);
    };
    var fail = function (txt, focus) { berr2.textContent = txt; berr2.hidden = !txt; if (txt && focus) focus.focus(); };
    buy.addEventListener('input', sync);
    buy.addEventListener('change', function () { fail(''); sync(); });
    $$('[data-q]', buy).forEach(function (b) { b.addEventListener('click', function () {
      qin.value = Math.min(p.max, Math.max(p.min, (parseInt(qin.value, 10) || p.min) + +b.getAttribute('data-q'))); sync();
    }); });
    if (qin) qin.addEventListener('blur', function () { qin.value = Math.min(p.max, Math.max(p.min, parseInt(qin.value, 10) || p.min)); sync(); });

    var file = $('#logo');
    if (file) {
      var drop = $('#drop'), pick = $('label', drop), ok = $('.drop-ok', drop), img = $('.prev img', drop), lab = $('span', pick), base = lab.textContent;
      var reset = function () { logo = { key: '', name: '' }; file.value = ''; ok.hidden = true; pick.hidden = false; lab.textContent = base; img.hidden = true; sync(); };
      $('.lnk', drop).addEventListener('click', function () { reset(); file.focus(); });
      file.addEventListener('change', function () {
        var f = file.files[0]; if (!f || busy) return;
        if (f.size > 10485760) { reset(); fail(T.e_peso); return; }
        busy = true; lab.textContent = T.logo_up; fail('');
        var fd = new FormData(); fd.append('t', T.tok); fd.append('logo', f);
        fetch('/api/logo.php', { method: 'POST', body: fd })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (!j || !j.key) throw j;
            logo = { key: j.key, name: f.name.slice(0, 60) };
            $('b', ok).textContent = f.name; pick.hidden = true; ok.hidden = false;
            if (/^image\//.test(f.type)) { var rd = new FileReader(); rd.onload = function () { img.src = rd.result; img.hidden = false; }; rd.readAsDataURL(f); }
            sync();
          })
          .catch(function (j) { reset(); fail(errText(j)); })
          .then(function () { busy = false; });
      });
    }
    buy.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var it = item();
      if (Object.keys(p.c).length && !it.c) return fail(fill(T.e_opcion, { name: $('input[name=c]', buy).closest('fieldset').querySelector('legend').firstChild.textContent.trim() }), $('input[name=c]', buy));
      if (Object.keys(p.s).length && !it.s) return fail(fill(T.e_opcion, { name: $('input[name=s]', buy).closest('fieldset').querySelector('legend').textContent.trim() }), $('input[name=s]', buy));
      if (p.l === 2 && !it.logo) return fail(fill(T.e_logo, { name: p.n }), file);
      if (it.q < p.min) return fail(fill(T.min_qty, { n: p.min }), qin);
      var er = add(it);
      if (er) return fail(er, qin);
      fail(''); say(T.added); openBag();
    });
    sync();
  }

  render();
  if (/[?&]bolsa=1/.test(location.search)) { history.replaceState(null, '', location.pathname); if (bag.length) openBag(); }
})();
