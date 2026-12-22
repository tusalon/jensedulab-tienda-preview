// Botón de regresar: la app instalada en iPhone no tiene el del navegador.
// Si se llegó desde otra pantalla de la tienda, vuelve a ella; si no, sigue el enlace (catálogo o portada).
(function () {
  'use strict';
  var root = new URL('../', document.currentScript.src).href;
  var from = document.referrer.split('#')[0];
  var inside = from.indexOf(root) === 0 && from !== location.href.split('#')[0] && history.length > 1;
  if (!inside) return;
  [].forEach.call(document.querySelectorAll('[data-back]'), function (b) {
    b.hidden = false;   // en la portada solo aparece cuando hay a dónde volver
    b.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.back();
    });
  });
})();
