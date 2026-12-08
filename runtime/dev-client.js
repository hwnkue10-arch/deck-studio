(function () {
  'use strict';

  try {
    var es = new EventSource('/__events');
    es.addEventListener('reload', function () {
      if (window.Deck && typeof window.Deck.saveState === 'function') {
        window.Deck.saveState();
      }
      window.location.reload();
    });
    es.addEventListener('comments', function () {
      window.dispatchEvent(new CustomEvent('deck:comments-changed'));
    });
  } catch (_) {}

  var fatal = window.__DECK_FATAL__;
  var diag = window.__DECK_DIAGNOSTICS__;
  var errors = (fatal && fatal.errors) || (diag && diag.errors) || [];

  if (errors.length === 0) return;

  var bar = document.createElement('div');
  bar.id = 'deck-dev-overlay';
  bar.setAttribute('data-deck-ui', '1');
  bar.style.cssText =
    'position:fixed;left:16px;right:16px;bottom:34px;z-index:9999;' +
    'font-family:ui-monospace,Consolas,monospace;font-size:13px;line-height:1.5;' +
    'border-radius:10px;padding:12px 16px;box-shadow:0 12px 32px rgba(0,0,0,0.45);' +
    'max-height:40vh;overflow:auto;' +
    'background:rgba(127, 29, 29, 0.94);border:1px solid #F87171;color:#FEE2E2;';

  var lines = errors.map(function (e) {
    var loc = e.file ? e.file + ':' + e.line + ':' + e.col + ' ' : '';
    return loc + e.code + ' ' + e.message;
  });
  bar.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:700">' +
    '<span>컴파일 오류 ' + errors.length + '건 (Esc로 닫기)</span>' +
    '</div><pre style="margin:0;white-space:pre-wrap">' +
    lines.join('\n').replace(/</g, '&lt;') +
    '</pre>';

  document.body.appendChild(bar);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar.parentNode) {
      bar.parentNode.removeChild(bar);
    }
  });
})();
