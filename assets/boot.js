// Va en la cabecera y sin defer: marca que hay JavaScript y pone el tema antes del primer pintado (sin destello).
(function () {
  var h = document.documentElement, KEY = 'jens_tema';
  var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  h.classList.add('js');
  function saved() { try { var t = localStorage.getItem(KEY); return t === 'dark' || t === 'light' ? t : ''; } catch (e) { return ''; } }
  function apply(t) {
    h.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', t === 'dark' ? '#141416' : '#f4f4f5');
  }
  apply(saved() || (dark && dark.matches ? 'dark' : 'light'));
  // Mientras no haya elección guardada, sigue al sistema
  if (dark && dark.addEventListener) dark.addEventListener('change', function () { if (!saved()) apply(dark.matches ? 'dark' : 'light'); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) apply(saved() || (dark && dark.matches ? 'dark' : 'light')); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(saved() || (dark && dark.matches ? 'dark' : 'light')); });
  window.jensTema = function (t) { try { localStorage.setItem(KEY, t); } catch (e) { /* navegación privada */ } apply(t); };
})();
