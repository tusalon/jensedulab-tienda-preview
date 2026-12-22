// Solo para la copia pública de GitHub Pages: ahí no hay servidor, así que nada se envía ni se guarda.
(function () {
  var en = document.documentElement.lang === 'en';
  var msg = en ? 'Design preview: orders and messages are activated on the final site.' : 'Vista previa del diseño: los pedidos y mensajes se activan en la web final.';
  var st = document.getElementById('shop-t'), T = JSON.parse(st.textContent);
  T.e_vista = msg; st.textContent = JSON.stringify(T);
  var fm = document.getElementById('fmsg');
  if (fm) fm.setAttribute('data-err', msg);
  window.fetch = function (url) {   // el logo que se elija se queda en el navegador
    var b = /logo\.php/.test(url) ? { key: '00000000000000000000000000000000' } : { error: 'vista' };
    return Promise.resolve(new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } }));
  };
  var cat = new URLSearchParams(location.search).get('cat');
  document.addEventListener('DOMContentLoaded', function () {
    var a = cat && [].filter.call(document.querySelectorAll('#filters a'), function (x) { return x.getAttribute('data-cat') === cat; })[0];
    if (a) a.click();
  });
})();
