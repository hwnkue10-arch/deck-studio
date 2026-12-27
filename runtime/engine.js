(function () {
  'use strict';

  var stage = document.getElementById('stage');
  if (!stage) return;

  var sections = Array.prototype.slice.call(stage.querySelectorAll(':scope > section'));
  var meta = window.__DECK_META__ || {
    title: document.title,
    total: sections.length,
    timerMinutes: 20,
    slides: [],
    notes: [],
  };
  var params = new URLSearchParams(window.location.search);
  var isStill = params.has('still');
  var isPresenter = params.has('presenter');
  var isHandout = params.has('handout');

  function reducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  if (isStill) {
    document.documentElement.classList.add('still');
  }
  if (isPresenter) {
    document.documentElement.classList.add('presenter-mode');
  }

  var state = {
    index: 0,
    step: 0,
    notesOpen: false,
    blackOpen: false,
    gridOpen: false,
  };

  var activeCounts = [];
  var jumpBuffer = '';
  var jumpTimer = null;
  var leaveTimer = null;
  var presenterWin = null;
  var gridBuilt = false;
  var savedPrintState = null;
  var lastChapterText = '';
  var lastTrackPct = null;

  function hashTitle(str) {
    var h = 2166136261;
    var s = String(str || 'deck');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  var bc = null;
  try {
    if (typeof BroadcastChannel === 'function') {
      bc = new BroadcastChannel('deck:' + hashTitle(meta.title));
    }
  } catch (_) {
    bc = null;
  }

  // Build HUD, Blackout, Notes, Grid overlays
  var hud = document.createElement('div');
  hud.id = 'deck-hud';
  hud.setAttribute('data-deck-ui', '1');
  hud.innerHTML = '<div id="deck-hud-bar"></div><div id="deck-hud-counter" title="전체 슬라이드 그리드 열기 (G)"></div>';
  document.body.appendChild(hud);
  var hudBar = document.getElementById('deck-hud-bar');
  var hudCounter = document.getElementById('deck-hud-counter');
  hudCounter.addEventListener('click', function (e) {
    e.stopPropagation();
    toggleGrid();
  });

  var blackout = document.createElement('div');
  blackout.id = 'deck-black';
  blackout.setAttribute('data-deck-ui', '1');
  document.body.appendChild(blackout);

  var notesPanel = document.createElement('aside');
  notesPanel.id = 'deck-notes';
  notesPanel.setAttribute('data-deck-ui', '1');
  notesPanel.innerHTML = '<div id="deck-notes-head">발표자 노트 (N)</div><div id="deck-notes-body"></div>';
  document.body.appendChild(notesPanel);
  var notesBody = document.getElementById('deck-notes-body');

  var gridPanel = document.createElement('div');
  gridPanel.id = 'deck-grid';
  gridPanel.setAttribute('data-deck-ui', '1');
  gridPanel.innerHTML =
    '<div id="deck-grid-head"><span>슬라이드 전체 보기 (G / Esc 닫기)</span><div class="deck-grid-head-r"><span id="deck-grid-count"></span><button type="button" id="deck-grid-close">✕ 닫기</button></div></div>' +
    '<div id="deck-grid-items"></div>';
  document.body.appendChild(gridPanel);
  var gridItems = document.getElementById('deck-grid-items');
  var gridCount = document.getElementById('deck-grid-count');
  document.getElementById('deck-grid-close').addEventListener('click', function (e) {
    e.stopPropagation();
    toggleGrid(false);
  });
  gridPanel.addEventListener('click', function (e) {
    if (e.target === gridPanel || e.target === gridItems) {
      toggleGrid(false);
    }
  });

  // Presenter UI
  var presEls = null;
  var presTimerSec = 0;
  var presTimerRunning = true;

  function formatTimer(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  if (isPresenter) {
    var shell = document.createElement('div');
    shell.id = 'deck-presenter-shell';
    shell.setAttribute('data-deck-ui', '1');
    shell.innerHTML =
      '<div id="deck-presenter-bar">' +
      '  <span class="pres-timer" id="pres-timer">00:00</span>' +
      '  <button type="button" class="pres-btn" id="pres-toggle">일시정지</button>' +
      '  <button type="button" class="pres-btn" id="pres-reset">리셋</button>' +
      '  <button type="button" class="pres-btn" id="pres-prev">이전</button>' +
      '  <button type="button" class="pres-btn" id="pres-next">다음</button>' +
      '  <span class="pres-pos" id="pres-pos">1 / 1</span>' +
      '  <span class="pres-clock" id="pres-clock"></span>' +
      '</div>' +
      '<div id="deck-presenter-stage-slot"></div>' +
      '<div id="deck-presenter-side">' +
      '  <div id="deck-next-wrap">' +
      '    <div class="pres-side-title">다음 상태 미리보기</div>' +
      '    <div id="deck-next-preview"></div>' +
      '  </div>' +
      '  <div id="deck-presenter-notes">' +
      '    <div class="pres-side-title">발표자 노트</div>' +
      '    <div id="deck-presenter-notes-body"></div>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(shell);

    var stageSlot = document.getElementById('deck-presenter-stage-slot');
    stageSlot.appendChild(stage);

    presEls = {
      timer: document.getElementById('pres-timer'),
      toggle: document.getElementById('pres-toggle'),
      reset: document.getElementById('pres-reset'),
      prev: document.getElementById('pres-prev'),
      next: document.getElementById('pres-next'),
      pos: document.getElementById('pres-pos'),
      clock: document.getElementById('pres-clock'),
      stageSlot: stageSlot,
      nextPreview: document.getElementById('deck-next-preview'),
      notesBody: document.getElementById('deck-presenter-notes-body'),
    };

    presEls.toggle.addEventListener('click', function () {
      presTimerRunning = !presTimerRunning;
      presEls.toggle.textContent = presTimerRunning ? '일시정지' : '재개';
    });
    presEls.reset.addEventListener('click', function () {
      presTimerSec = 0;
      presEls.timer.textContent = '00:00';
      presEls.timer.classList.remove('overtime');
    });
    presEls.prev.addEventListener('click', function () {
      prev();
    });
    presEls.next.addEventListener('click', function () {
      next();
    });

    function updateClockAndTimer() {
      var now = new Date();
      presEls.clock.textContent =
        String(now.getHours()).padStart(2, '0') +
        ':' +
        String(now.getMinutes()).padStart(2, '0') +
        ':' +
        String(now.getSeconds()).padStart(2, '0');
    }
    updateClockAndTimer();
    setInterval(function () {
      if (presTimerRunning) {
        presTimerSec++;
        presEls.timer.textContent = formatTimer(presTimerSec);
        var limitSec = (meta.timerMinutes || 20) * 60;
        presEls.timer.classList.toggle('overtime', presTimerSec >= limitSec);
      }
      updateClockAndTimer();
    }, 1000);
  }

  var fitInsets = { left: 0, top: 0, right: 0, bottom: 0 };

  function fit() {
    var boxW = window.innerWidth;
    var boxH = window.innerHeight;
    var offX = 0;
    var offY = 0;
    if (isPresenter && presEls && presEls.stageSlot) {
      var rect = presEls.stageSlot.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        boxW = rect.width;
        boxH = rect.height;
      }
    } else {
      offX = fitInsets.left || 0;
      offY = fitInsets.top || 0;
      boxW = Math.max(100, window.innerWidth - offX - (fitInsets.right || 0));
      boxH = Math.max(100, window.innerHeight - offY - (fitInsets.bottom || 0));
    }
    var k = Math.min(boxW / 1920, boxH / 1080);
    var tx = offX + (boxW - 1920 * k) / 2;
    var ty = offY + (boxH - 1080 * k) / 2;
    stage.style.setProperty('--k', String(k));
    stage.style.setProperty('--tx', tx + 'px');
    stage.style.setProperty('--ty', ty + 'px');
    window.dispatchEvent(new CustomEvent('deck:fit'));
  }

  function hydrateAssets() {
    var el = document.getElementById('deck-assets');
    if (!el) return;
    var map;
    try {
      map = JSON.parse(el.textContent || '{}');
    } catch (_) {
      return;
    }
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      document.documentElement.style.setProperty('--' + k, 'url("' + map[k] + '")');
    }
    var targets = document.querySelectorAll('[data-asset]');
    for (var j = 0; j < targets.length; j++) {
      var node = targets[j];
      var key = node.getAttribute('data-asset');
      var uri = map[key];
      if (!uri) continue;
      if (node.tagName === 'IMG') {
        node.src = uri;
      } else {
        node.setAttribute('href', uri);
      }
    }
  }

  function fontsGate() {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    return Promise.race([
      document.fonts.ready,
      new Promise(function (resolve) {
        setTimeout(resolve, 2500);
      }),
    ]);
  }

  function initRoutes() {
    for (var i = 0; i < sections.length; i++) {
      var sec = sections[i];
      var drs = sec.querySelectorAll('.dr');
      for (var j = 0; j < drs.length; j++) {
        var dr = drs[j];
        var len = 0;
        var ms = 600;
        try {
          if (typeof dr.getTotalLength === 'function') {
            len = dr.getTotalLength();
            ms = Math.round(420 + (Math.min(len, 1800) / 1800) * 480);
          }
        } catch (_) {
          ms = 600;
        }
        var dStr = getComputedStyle(dr).getPropertyValue('--d') || '0';
        var dMs = parseFloat(dStr) || 0;
        dr.style.setProperty('--draw-ms', ms + 'ms');

        var drId = dr.getAttribute('id');
        if (drId) {
          var linked = sec.querySelectorAll('[data-for-dr="' + drId + '"]');
          for (var k = 0; k < linked.length; k++) {
            var lnk = linked[k];
            if (lnk.classList.contains('cm')) {
              lnk.style.setProperty('--cm-ms', ms + 150 + 'ms');
            } else if (lnk.classList.contains('cm-loop')) {
              lnk.style.setProperty('--cm-ms', Math.max(5800, ms * 7) + 'ms');
            }
            if (lnk.classList.contains('arr')) {
              lnk.style.setProperty('--arr-ms', dMs + ms + 'ms');
            }
          }
          var afters = sec.querySelectorAll('[data-after-dr="' + drId + '"]');
          for (var m = 0; m < afters.length; m++) {
            afters[m].style.setProperty('--after-ms', dMs + ms + 'ms');
          }
        }
      }
    }
  }

  function parseRange(spec) {
    if (!spec) return function () { return false; };
    var parts = String(spec).split(',');
    var ranges = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      var dash = p.indexOf('-');
      if (dash !== -1) {
        var a = parseInt(p.slice(0, dash), 10);
        var b = parseInt(p.slice(dash + 1), 10);
        if (!isNaN(a) && !isNaN(b)) ranges.push([a, b]);
      } else {
        var n = parseInt(p, 10);
        if (!isNaN(n)) ranges.push([n, n]);
      }
    }
    return function (step) {
      for (var j = 0; j < ranges.length; j++) {
        if (step >= ranges[j][0] && step <= ranges[j][1]) return true;
      }
      return false;
    };
  }

  function formatCountValue(val, dec, useGrouping) {
    var fixed = Number(val).toFixed(dec);
    if (!useGrouping) return fixed;
    var parts = fixed.split('.');
    parts[0] = Number(parts[0]).toLocaleString('en-US');
    return parts.join('.');
  }

  function finish() {
    if (activeCounts.length === 0) return false;
    var list = activeCounts.slice();
    activeCounts = [];
    for (var i = 0; i < list.length; i++) {
      cancelAnimationFrame(list[i].raf);
      list[i].el.textContent = list[i].finalText;
    }
    return true;
  }

  function startCountUp(el, target, dec, useGrouping) {
    var finalText = formatCountValue(target, dec, useGrouping);
    var entry = { el: el, raf: 0, finalText: finalText };
    var startTime = performance.now();
    var duration = 900;
    function tick(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatCountValue(target * eased, dec, useGrouping);
      if (t < 1) {
        entry.raf = requestAnimationFrame(tick);
      } else {
        el.textContent = finalText;
        var idx = activeCounts.indexOf(entry);
        if (idx !== -1) activeCounts.splice(idx, 1);
      }
    }
    activeCounts.push(entry);
    entry.raf = requestAnimationFrame(tick);
  }

  function maxStepsFor(sec) {
    return Math.max(0, parseInt(sec.getAttribute('data-steps') || '0', 10) || 0);
  }

  var STEP_SELECTOR =
    '[data-s],[data-hi],[data-dim],[data-count],.fu,.fi,.wl,.wd,.sx,.dn,.dr,.cm,.cm-loop,.arr,.after-dr,.only';

  function apply(sec, step, prevStep, animate) {
    var nodes = sec.querySelectorAll(STEP_SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var wasIn = el.classList.contains('in');
      var rawS = el.getAttribute('data-s');
      var sReq = rawS !== null ? parseInt(rawS, 10) : 0;
      if (isNaN(sReq)) sReq = 0;

      var sOk = step >= sReq;
      var hiSpec = el.getAttribute('data-hi');
      var isHi = hiSpec ? parseRange(hiSpec)(step) : false;
      var isOnly = el.classList.contains('only');
      var visible = sOk && (!isOnly || isHi);
      var dimSpec = el.getAttribute('data-dim');
      var isDim = visible && !isHi && (dimSpec ? parseRange(dimSpec)(step) : false);

      el.classList.toggle('in', sOk);
      el.classList.toggle('hi', isHi);
      el.classList.toggle('dim', isDim);

      if (el.hasAttribute('data-count')) {
        var target = parseFloat(el.getAttribute('data-count'));
        var dec = parseInt(el.getAttribute('data-dec') || '0', 10) || 0;
        if (!el.hasAttribute('data-count-raw')) {
          el.setAttribute('data-count-raw', el.textContent || '');
        }
        var useGroup = el.getAttribute('data-count-raw').indexOf(',') !== -1;
        if (!isNaN(target)) {
          if (sOk && !wasIn && animate && !isStill) {
            startCountUp(el, target, dec, useGroup);
          } else if (sOk) {
            el.textContent = formatCountValue(target, dec, useGroup);
          }
        }
      }
    }

    sec.dataset.step = String(step < 0 ? 0 : step);

    var gos = sec.querySelectorAll('[data-go]');
    for (var g = 0; g < gos.length; g++) {
      var smil = gos[g];
      var goK = parseInt(smil.getAttribute('data-go') || '0', 10);
      if (isNaN(goK)) continue;
      var wrap = smil.closest ? smil.closest('.mv, .mvg') : null;
      if (step >= goK && prevStep < goK) {
        if (wrap) wrap.classList.add('run');
        try {
          if (typeof smil.beginElement === 'function') smil.beginElement();
        } catch (_) {}
      } else if (step < goK && prevStep >= goK) {
        if (wrap) wrap.classList.remove('run');
        try {
          if (typeof smil.endElement === 'function') smil.endElement();
        } catch (_) {}
      }
    }

    if (isStill) {
      var svgs = sec.querySelectorAll('svg');
      for (var s = 0; s < svgs.length; s++) {
        try {
          if (typeof svgs[s].setCurrentTime === 'function') svgs[s].setCurrentTime(1e4);
          if (typeof svgs[s].pauseAnimations === 'function') svgs[s].pauseAnimations();
        } catch (_) {}
      }
    }
  }

  function parseRgba(str) {
    if (!str || str === 'none' || str === 'transparent') return null;
    var s = String(str).trim();
    var m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (m) {
      return {
        r: Math.round(Number(m[1])),
        g: Math.round(Number(m[2])),
        b: Math.round(Number(m[3])),
        a: m[4] === undefined ? 1 : Number(m[4]),
      };
    }
    var hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      var h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: 1,
      };
    }
    return null;
  }

  function relLum(c) {
    if (!c) return 0;
    var arr = [c.r, c.g, c.b].map(function (v) {
      var n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * arr[0] + 0.7152 * arr[1] + 0.0722 * arr[2];
  }

  function contrastRatio(c1, c2) {
    var l1 = relLum(c1);
    var l2 = relLum(c2);
    var hi = Math.max(l1, l2);
    var lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function resolveSvgTextBg(textEl, svg, sec) {
    var tx = parseFloat(textEl.getAttribute('x'));
    var ty = parseFloat(textEl.getAttribute('y'));
    var fontSize = parseFloat(getComputedStyle(textEl).fontSize) || 18;
    var py = isNaN(ty) ? NaN : ty - fontSize * 0.35;

    if (!isNaN(tx) && !isNaN(py)) {
      var shapes = svg.querySelectorAll('rect, circle');
      for (var i = shapes.length - 1; i >= 0; i--) {
        var sh = shapes[i];
        if (typeof sh.compareDocumentPosition === 'function' && !(sh.compareDocumentPosition(textEl) & 4)) {
          continue;
        }
        var fillC = parseRgba(getComputedStyle(sh).fill);
        if (!fillC || fillC.a <= 0.15) continue;
        if (sh.tagName.toLowerCase() === 'rect') {
          var rx = parseFloat(sh.getAttribute('x')) || 0;
          var ry = parseFloat(sh.getAttribute('y')) || 0;
          var rw = parseFloat(sh.getAttribute('width')) || 0;
          var rh = parseFloat(sh.getAttribute('height')) || 0;
          if (tx >= rx && tx <= rx + rw && py >= ry && py <= ry + rh) return fillC;
        } else if (sh.tagName.toLowerCase() === 'circle') {
          var cx = parseFloat(sh.getAttribute('cx')) || 0;
          var cy = parseFloat(sh.getAttribute('cy')) || 0;
          var r = parseFloat(sh.getAttribute('r')) || 0;
          if ((tx - cx) * (tx - cx) + (py - cy) * (py - cy) <= r * r) return fillC;
        }
      }
    }

    var el = svg;
    while (el && el.nodeType === 1) {
      var bgC = parseRgba(getComputedStyle(el).backgroundColor);
      if (bgC && bgC.a > 0.15) return bgC;
      if (el === sec) break;
      el = el.parentElement;
    }
    return parseRgba(getComputedStyle(sec || document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
  }

  function svgTextNeedsHalo(textEl, svg) {
    var mode = textEl.getAttribute('data-halo');
    if (mode === 'none') return false;
    if (mode === 'on' || mode === 'always') return true;
    if (typeof textEl.getBoundingClientRect !== 'function') return false;
    var tb = textEl.getBoundingClientRect();
    if (!tb || tb.width === 0 || tb.height === 0) return false;
    var k = parseFloat(stage.style.getPropertyValue('--k')) || 1;
    var pad = 8 * Math.max(0.3, k);
    var lines = svg.querySelectorAll('path, line, polyline');
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (ln.classList && ln.classList.contains('pulse-ring')) continue;
      var st = getComputedStyle(ln);
      if (!st || st.stroke === 'none' || parseFloat(st.strokeWidth) <= 0) continue;
      var lb = ln.getBoundingClientRect();
      if (!lb || (lb.width === 0 && lb.height === 0)) continue;
      if (
        lb.right >= tb.left - pad &&
        lb.left <= tb.right + pad &&
        lb.bottom >= tb.top - pad &&
        lb.top <= tb.bottom + pad
      ) {
        return true;
      }
    }
    return false;
  }

  function initSvgLabels(scopeEl) {
    var root = scopeEl || stage;
    var labels = root.querySelectorAll('svg text.svg-label');
    for (var i = 0; i < labels.length; i++) {
      var textEl = labels[i];
      var svg = textEl.ownerSVGElement;
      if (!svg) continue;
      var sec = svg.closest ? svg.closest('section') : null;
      var bgC = resolveSvgTextBg(textEl, svg, sec);
      var fontSize = parseFloat(getComputedStyle(textEl).fontSize) || 18;
      var fgC = parseRgba(getComputedStyle(textEl).fill);
      if (fgC && contrastRatio(fgC, bgC) < 2.0) {
        textEl.style.fill = relLum(bgC) < 0.35 ? 'var(--ink-on-dark)' : 'var(--ink)';
      }
      if (svgTextNeedsHalo(textEl, svg)) {
        var w = Math.max(2, Math.min(3.5, Math.round(fontSize * 0.14 * 2) / 2));
        textEl.style.setProperty('--svg-halo', 'rgb(' + bgC.r + ', ' + bgC.g + ', ' + bgC.b + ')');
        textEl.style.setProperty('--svg-halo-w', w + 'px');
      } else {
        textEl.style.setProperty('--svg-halo', 'none');
        textEl.style.setProperty('--svg-halo-w', '0px');
      }
    }
  }

  function renderNotesInto(targetEl, noteText) {
    if (!noteText) {
      targetEl.textContent = '(이 슬라이드에는 발표자 노트가 없습니다.)';
      return;
    }
    targetEl.innerHTML = '';
    var lines = noteText.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();
      if (trimmed === '말할 것' || trimmed === '질문 대비') {
        var span = document.createElement('span');
        span.className = 'note-heading';
        span.textContent = trimmed;
        targetEl.appendChild(span);
      } else {
        targetEl.appendChild(document.createTextNode(line));
      }
      if (i < lines.length - 1) {
        targetEl.appendChild(document.createTextNode('\n'));
      }
    }
  }

  function cloneSectionStatic(sec, step) {
    var clone = sec.cloneNode(true);
    var withIds = clone.querySelectorAll('[id]');
    for (var i = 0; i < withIds.length; i++) {
      withIds[i].removeAttribute('id');
    }
    clone.classList.remove('leaving', 'entering', 'no-child-anim');
    clone.classList.add('active');
    apply(clone, step, -1, false);
    return clone;
  }

  function updatePresenterView() {
    if (!isPresenter || !presEls) return;
    var total = sections.length || 1;
    var sec = sections[state.index];
    var max = sec ? maxStepsFor(sec) : 0;
    presEls.pos.textContent =
      state.index + 1 + ' / ' + total + (max > 0 ? ' · step ' + state.step + '/' + max : '');

    var noteText = (meta.notes && meta.notes[state.index]) || '';
    renderNotesInto(presEls.notesBody, noteText);

    presEls.nextPreview.innerHTML = '';
    if (sec && state.step < max) {
      presEls.nextPreview.appendChild(cloneSectionStatic(sec, state.step + 1));
    } else if (state.index + 1 < sections.length) {
      presEls.nextPreview.appendChild(cloneSectionStatic(sections[state.index + 1], 0));
    } else {
      presEls.nextPreview.textContent = '마지막 슬라이드입니다';
    }
  }

  function updateHudAndNotes() {
    var total = sections.length || 1;
    var sec = sections[state.index];
    var max = sec ? maxStepsFor(sec) : 0;
    var pct = ((state.index + 1) / total) * 100;
    hudBar.style.width = pct.toFixed(2) + '%';
    hudCounter.textContent =
      state.index + 1 + ' / ' + total + (max > 0 ? '  ·  step ' + state.step + '/' + max : '');

    var noteText = (meta.notes && meta.notes[state.index]) || '';
    renderNotesInto(notesBody, noteText);

    if (gridBuilt) {
      var cards = gridItems.querySelectorAll('.deck-grid-card');
      for (var i = 0; i < cards.length; i++) {
        cards[i].classList.toggle('active-card', i === state.index);
      }
    }

    updatePresenterView();
  }

  function updateHash() {
    if (isStill) return;
    var no = state.index + 1;
    var h = state.step > 0 ? '#' + no + '.' + state.step : '#' + no;
    if (window.location.hash !== h) {
      try {
        history.replaceState(null, '', h);
      } catch (_) {}
    }
  }

  function broadcastSync(slideId, step) {
    var msg = { __deckSync: true, type: 'goto', slideId: slideId, step: step };
    if (presenterWin && !presenterWin.closed) {
      try {
        presenterWin.postMessage(msg, '*');
      } catch (_) {}
    }
    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage(msg, '*');
      } catch (_) {}
    }
    if (bc) {
      try {
        bc.postMessage(msg);
      } catch (_) {}
    }
  }

  var mountedPlugin = null;
  var mountedSlideScript = null;

  function makeSlideScriptApi(cleanups) {
    return {
      deck: window.Deck,
      isStill: isStill,
      reducedMotion: reducedMotion,
      onCleanup: function (fn) {
        if (typeof fn === 'function') cleanups.push(fn);
      },
    };
  }

  function unmountActivePlugin() {
    if (mountedPlugin) {
      try {
        if (typeof mountedPlugin.plugin.unmount === 'function') {
          mountedPlugin.plugin.unmount(mountedPlugin.sec);
        }
      } catch (_) {}
      mountedPlugin = null;
    }
    if (mountedSlideScript) {
      try {
        if (typeof mountedSlideScript.script.unmount === 'function') {
          mountedSlideScript.script.unmount(mountedSlideScript.sec);
        }
      } catch (_) {}
      var list = mountedSlideScript.cleanups || [];
      for (var i = 0; i < list.length; i++) {
        try {
          list[i]();
        } catch (_) {}
      }
      mountedSlideScript = null;
    }
  }

  function mountPluginIfNeeded(sec) {
    if (!sec) return;
    var name = sec.getAttribute('data-plugin');
    if (name) {
      var reg = window.DeckPlugins;
      var plugin = reg && reg[name];
      if (plugin) {
        mountedPlugin = { sec: sec, name: name, plugin: plugin };
        try {
          if (typeof plugin.mount === 'function') {
            plugin.mount(sec, window.Deck);
          }
        } catch (_) {}
      }
    }
    var sName = sec.getAttribute('data-slide-script');
    if (sName) {
      var sReg = window.DeckSlideScripts;
      var script = sReg && sReg[sName];
      if (script) {
        var cleanups = [];
        var api = makeSlideScriptApi(cleanups);
        mountedSlideScript = { sec: sec, name: sName, script: script, api: api, cleanups: cleanups };
        try {
          if (typeof script.mount === 'function') {
            script.mount(sec, api);
          }
        } catch (_) {}
      }
    }
  }

  function notifyPluginStep(sec, step) {
    if (mountedPlugin && mountedPlugin.sec === sec) {
      try {
        if (typeof mountedPlugin.plugin.onStep === 'function') {
          mountedPlugin.plugin.onStep(sec, step);
        }
      } catch (_) {}
    }
    if (mountedSlideScript && mountedSlideScript.sec === sec) {
      try {
        if (typeof mountedSlideScript.script.onStep === 'function') {
          mountedSlideScript.script.onStep(sec, step, mountedSlideScript.api);
        }
      } catch (_) {}
    }
  }

  function go(i, s, opts) {
    if (sections.length === 0) return;
    finish();
    var options = opts || {};
    var animate = Boolean(options.animate) && !isStill;
    var nextIndex = Math.max(0, Math.min(i, sections.length - 1));
    var nextSec = sections[nextIndex];
    var max = maxStepsFor(nextSec);
    var nextStep = Math.max(0, Math.min(s, max));

    var slideChanged = nextIndex !== state.index || !nextSec.classList.contains('active');
    var prevStep = slideChanged ? -1 : state.step;

    if (slideChanged) {
      resetLoupeZoom();
      unmountActivePlugin();
      if (leaveTimer) {
        clearTimeout(leaveTimer);
        leaveTimer = null;
      }
      var prevIndex = state.index;
      var prevSec = sections[prevIndex];
      var hasPrev = Boolean(prevSec && prevSec !== nextSec && prevSec.classList.contains('active'));
      var dir = nextIndex >= prevIndex ? 'fwd' : 'back';
      var tr = nextSec.getAttribute('data-transition') || 'fade';

      for (var idx = 0; idx < sections.length; idx++) {
        var secItem = sections[idx];
        if (secItem !== nextSec) {
          secItem.classList.remove('entering', 'no-child-anim');
          if (!hasPrev || secItem !== prevSec) {
            secItem.classList.remove('active', 'leaving');
            delete secItem.dataset.leaveTr;
          }
          var prevGos = secItem.querySelectorAll('[data-go]');
          for (var pg = 0; pg < prevGos.length; pg++) {
            try {
              if (typeof prevGos[pg].endElement === 'function') prevGos[pg].endElement();
            } catch (_) {}
          }
          var prevRuns = secItem.querySelectorAll('.mv.run, .mvg.run');
          for (var pr = 0; pr < prevRuns.length; pr++) {
            prevRuns[pr].classList.remove('run');
          }
        }
      }
      state.index = nextIndex;
      state.step = nextStep;

      if (animate && hasPrev && tr !== 'none') {
        nextSec.classList.add('no-child-anim');
        apply(nextSec, -1, -1, false);
        nextSec.dataset.dir = dir;
        nextSec.classList.add('entering');
        void nextSec.offsetWidth;
        nextSec.classList.remove('entering');

        prevSec.dataset.dir = dir;
        prevSec.dataset.leaveTr = tr;
        prevSec.classList.remove('active');
        prevSec.classList.add('leaving');

        nextSec.classList.add('active');
        nextSec.classList.remove('no-child-anim');
        mountPluginIfNeeded(nextSec);
        initSvgLabels(nextSec);
        try {
          animateChapterPill(nextSec, hasPrev ? prevSec : null, true);
        } catch (_) {}
        try {
          animateProgressTracks(nextSec, nextIndex, true);
        } catch (_) {}

        leaveTimer = setTimeout(function () {
          prevSec.classList.remove('leaving');
          delete prevSec.dataset.leaveTr;
          leaveTimer = null;
        }, 540);

        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (state.index === nextIndex) {
              apply(nextSec, nextStep, -1, true);
              notifyPluginStep(nextSec, nextStep);
              initSvgLabels(nextSec);
              window.dispatchEvent(new CustomEvent('deck:statechange'));
            }
          });
        });
      } else {
        if (hasPrev) {
          prevSec.classList.remove('active', 'leaving');
          delete prevSec.dataset.leaveTr;
        }
        nextSec.classList.remove('leaving', 'entering');
        document.documentElement.classList.add('no-anim');
        apply(nextSec, -1, -1, false);
        void nextSec.offsetWidth;
        nextSec.classList.add('active');
        mountPluginIfNeeded(nextSec);
        try {
          animateChapterPill(nextSec, hasPrev ? prevSec : null, false);
        } catch (_) {}
        try {
          animateProgressTracks(nextSec, nextIndex, false);
        } catch (_) {}

        if (animate) {
          document.documentElement.classList.remove('no-anim');
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              if (state.index === nextIndex) {
                apply(nextSec, nextStep, -1, true);
                notifyPluginStep(nextSec, nextStep);
                initSvgLabels(nextSec);
                window.dispatchEvent(new CustomEvent('deck:statechange'));
              }
            });
          });
        } else {
          apply(nextSec, nextStep, -1, false);
          notifyPluginStep(nextSec, nextStep);
          initSvgLabels(nextSec);
          requestAnimationFrame(function () {
            document.documentElement.classList.remove('no-anim');
            window.dispatchEvent(new CustomEvent('deck:statechange'));
          });
        }
      }
    } else {
      state.step = nextStep;
      if (animate) {
        apply(nextSec, nextStep, prevStep, true);
        notifyPluginStep(nextSec, nextStep);
        initSvgLabels(nextSec);
        window.dispatchEvent(new CustomEvent('deck:statechange'));
      } else {
        document.documentElement.classList.add('no-anim');
        apply(nextSec, nextStep, prevStep, false);
        notifyPluginStep(nextSec, nextStep);
        initSvgLabels(nextSec);
        requestAnimationFrame(function () {
          document.documentElement.classList.remove('no-anim');
          window.dispatchEvent(new CustomEvent('deck:statechange'));
        });
      }
    }

    updateHash();
    updateHudAndNotes();
    try {
      runScrambleIn(nextSec);
    } catch (_) {}
    if (slideChanged && animate) {
      try {
        runAutoConfettiIn(nextSec);
      } catch (_) {}
    }

    if (!options.fromSync && !isStill) {
      broadcastSync(nextSec.getAttribute('data-slide-id'), nextStep);
    }
  }

  function goBySlideId(slideId, step, opts) {
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getAttribute('data-slide-id') === slideId) {
        go(i, step, opts);
        return true;
      }
    }
    return false;
  }

  function next() {
    if (finish()) return;
    var sec = sections[state.index];
    if (!sec) return;
    var max = maxStepsFor(sec);
    if (state.step < max) {
      go(state.index, state.step + 1, { animate: true });
    } else if (state.index + 1 < sections.length) {
      go(state.index + 1, 0, { animate: true });
    }
  }

  function prev() {
    finish();
    if (state.step > 0) {
      go(state.index, state.step - 1, { animate: false });
    } else if (state.index > 0) {
      var prevSec = sections[state.index - 1];
      go(state.index - 1, maxStepsFor(prevSec), { animate: false });
    }
  }

  function parseHashTarget(hash) {
    if (!hash || hash === '#') return null;
    var mNum = hash.match(/^#(\d+)(?:\.(\d+))?$/);
    if (mNum) {
      var idx = Math.max(0, Math.min(parseInt(mNum[1], 10) - 1, sections.length - 1));
      var st = mNum[2] !== undefined ? parseInt(mNum[2], 10) : 0;
      return { index: idx, step: st };
    }
    var mId = hash.match(/^#([a-z][a-z0-9-]*)$/);
    if (mId) {
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getAttribute('data-slide-id') === mId[1]) {
          return { index: i, step: 0 };
        }
      }
    }
    return null;
  }

  function toggleNotes(force) {
    state.notesOpen = typeof force === 'boolean' ? force : !state.notesOpen;
    notesPanel.classList.toggle('open', state.notesOpen);
  }

  function toggleBlackout(force) {
    state.blackOpen = typeof force === 'boolean' ? force : !state.blackOpen;
    blackout.classList.toggle('open', state.blackOpen);
  }

  function fitGridThumbs() {
    if (!gridBuilt) return;
    var thumbs = gridItems.querySelectorAll('.deck-grid-thumb');
    for (var i = 0; i < thumbs.length; i++) {
      var tb = thumbs[i];
      var sec = tb.querySelector(':scope > section');
      if (!sec) continue;
      var w = tb.clientWidth || 320;
      sec.style.transform = 'scale(' + (w / 1920).toFixed(6) + ')';
    }
  }

  function buildGrid() {
    if (gridBuilt) return;
    gridBuilt = true;
    gridCount.textContent = sections.length + '장';
    for (var i = 0; i < sections.length; i++) {
      (function (idx) {
        var sec = sections[idx];
        var slideInfo = (meta.slides && meta.slides[idx]) || {};
        var card = document.createElement('div');
        card.className = 'deck-grid-card' + (idx === state.index ? ' active-card' : '');
        var thumb = document.createElement('div');
        thumb.className = 'deck-grid-thumb';
        thumb.appendChild(cloneSectionStatic(sec, maxStepsFor(sec)));
        var label = document.createElement('div');
        label.className = 'deck-grid-label';
        var noSpan = document.createElement('span');
        noSpan.textContent = String(idx + 1).padStart(2, '0');
        var titleSpan = document.createElement('span');
        titleSpan.textContent = slideInfo.title || sec.getAttribute('data-slide-id') || '';
        label.appendChild(noSpan);
        label.appendChild(titleSpan);
        card.appendChild(thumb);
        card.appendChild(label);
        card.addEventListener('click', function (e) {
          e.stopPropagation();
          toggleGrid(false);
          go(idx, 0, { animate: false });
        });
        gridItems.appendChild(card);
      })(i);
    }
  }

  function toggleGrid(force) {
    state.gridOpen = typeof force === 'boolean' ? force : !state.gridOpen;
    if (state.gridOpen) {
      buildGrid();
      updateHudAndNotes();
      requestAnimationFrame(fitGridThumbs);
    }
    gridPanel.classList.toggle('open', state.gridOpen);
  }

  function openPresenter() {
    var u = new URL(window.location.href);
    u.searchParams.set('presenter', '1');
    u.searchParams.delete('still');
    presenterWin = window.open(u.toString(), 'deck-presenter', 'width=1280,height=800');
  }

  function saveState() {
    var sec = sections[state.index];
    var payload = {
      slideId: sec ? sec.getAttribute('data-slide-id') : null,
      step: state.step,
      hashAtSave: window.location.hash,
      notesOpen: state.notesOpen,
      gridOpen: state.gridOpen,
    };
    try {
      sessionStorage.setItem('__deck_state__', JSON.stringify(payload));
    } catch (_) {}
  }

  function restoreInitialTarget() {
    var saved = null;
    try {
      var raw = sessionStorage.getItem('__deck_state__');
      if (raw) {
        sessionStorage.removeItem('__deck_state__');
        saved = JSON.parse(raw);
      }
    } catch (_) {
      saved = null;
    }

    var hashTarget = parseHashTarget(window.location.hash);
    var targetIndex = 0;
    var targetStep = 0;

    if (!isStill && saved && saved.slideId && window.location.hash === saved.hashAtSave) {
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getAttribute('data-slide-id') === saved.slideId) {
          targetIndex = i;
          targetStep = Math.min(saved.step || 0, maxStepsFor(sections[i]));
          if (saved.notesOpen) toggleNotes(true);
          if (saved.gridOpen) toggleGrid(true);
          return { index: targetIndex, step: targetStep };
        }
      }
    }

    if (hashTarget) {
      targetIndex = hashTarget.index;
      targetStep = hashTarget.step;
    }

    if (isStill) {
      var stepParam = params.get('step');
      var max = sections[targetIndex] ? maxStepsFor(sections[targetIndex]) : 0;
      if (!stepParam || stepParam === 'final') {
        targetStep = max;
      } else {
        var parsedStep = parseInt(stepParam, 10);
        targetStep = isNaN(parsedStep) ? max : Math.max(0, Math.min(parsedStep, max));
      }
    }

    return { index: targetIndex, step: targetStep };
  }

  // Sync message handlers
  function handleSyncMessage(msg) {
    if (!msg || !msg.__deckSync) return;
    if (msg.type === 'hello') {
      var sec = sections[state.index];
      if (sec) broadcastSync(sec.getAttribute('data-slide-id'), state.step);
      return;
    }
    if (msg.type === 'goto' && msg.slideId) {
      goBySlideId(msg.slideId, msg.step || 0, { animate: false, fromSync: true });
    }
  }

  window.addEventListener('message', function (e) {
    handleSyncMessage(e.data);
  });
  if (bc) {
    bc.onmessage = function (e) {
      handleSyncMessage(e.data);
    };
  }

  // Print & Handout hooks
  window.addEventListener('beforeprint', function () {
    savedPrintState = { index: state.index, step: state.step };
    document.documentElement.classList.add('printing', 'no-anim');
    for (var i = 0; i < sections.length; i++) {
      var sec = sections[i];
      apply(sec, maxStepsFor(sec), -1, false);
      if (isHandout) {
        var noteEl = document.createElement('div');
        noteEl.className = 'print-note';
        var slideInfo = (meta.slides && meta.slides[i]) || {};
        var h2 = document.createElement('h2');
        h2.textContent = i + 1 + '. ' + (slideInfo.title || sec.getAttribute('data-slide-id') || '');
        var pre = document.createElement('pre');
        pre.textContent = (meta.notes && meta.notes[i]) || '(발표자 노트 없음)';
        noteEl.appendChild(h2);
        noteEl.appendChild(pre);
        sec.parentNode.insertBefore(noteEl, sec.nextSibling);
      }
    }
  });

  window.addEventListener('afterprint', function () {
    var notesToRemove = stage.querySelectorAll(':scope > .print-note');
    for (var i = 0; i < notesToRemove.length; i++) {
      notesToRemove[i].parentNode.removeChild(notesToRemove[i]);
    }
    document.documentElement.classList.remove('printing', 'no-anim');
    if (savedPrintState) {
      go(savedPrintState.index, savedPrintState.step, { animate: false, fromSync: true });
      savedPrintState = null;
    }
    fit();
  });

  // 2x Cursor Loupe Zoom (Z)
  var zoomActive = false;
  var loupeX = 960;
  var loupeY = 540;

  function updateLoupePoint(clientX, clientY) {
    var rect = stage.getBoundingClientRect();
    var k = rect.width / 1920 || 1;
    loupeX = Math.max(0, Math.min(1920, Math.round((clientX - rect.left) / k)));
    loupeY = Math.max(0, Math.min(1080, Math.round((clientY - rect.top) / k)));
    if (zoomActive && sections[state.index]) {
      sections[state.index].style.transformOrigin = loupeX + 'px ' + loupeY + 'px';
    }
  }

  function resetLoupeZoom() {
    if (!zoomActive) return;
    zoomActive = false;
    for (var i = 0; i < sections.length; i++) {
      sections[i].style.transform = '';
      sections[i].style.transformOrigin = '';
    }
  }

  function toggleLoupeZoom(force) {
    if (isStill || isPresenter || state.gridOpen) return;
    var nextZoom = typeof force === 'boolean' ? force : !zoomActive;
    if (!nextZoom) {
      resetLoupeZoom();
      return;
    }
    var sec = sections[state.index];
    if (!sec) return;
    zoomActive = true;
    sec.style.transition = 'opacity 0.25s ease, transform 0.18s ease-out';
    sec.style.transformOrigin = loupeX + 'px ' + loupeY + 'px';
    sec.style.transform = 'scale(2)';
  }

  if (!isStill && !isPresenter) {
    window.addEventListener('mousemove', function (e) {
      updateLoupePoint(e.clientX, e.clientY);
    });
    document.addEventListener(
      'click',
      function (e) {
        if (!zoomActive) return;
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-deck-ui]')) {
          resetLoupeZoom();
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        resetLoupeZoom();
      },
      true
    );
  }

  // Keyboard navigation
  window.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if ((e.key === 'z' || e.key === 'Z') && !isStill && !isPresenter && !state.gridOpen) {
      e.preventDefault();
      toggleLoupeZoom();
      return;
    }

    if (zoomActive) {
      if (e.key === 'Escape') {
        e.preventDefault();
        resetLoupeZoom();
        return;
      }
      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowLeft' ||
        e.key === ' ' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Enter' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === 'Backspace'
      ) {
        resetLoupeZoom();
      }
    }

    if (e.key === 'Escape' && lightboxEl && lightboxEl.classList.contains('open')) {
      e.preventDefault();
      closeLightbox();
      return;
    }

    if (e.key === 'Escape' && state.gridOpen) {
      e.preventDefault();
      toggleGrid(false);
      return;
    }

    if (/^[0-9]$/.test(e.key)) {
      jumpBuffer += e.key;
      if (jumpTimer) clearTimeout(jumpTimer);
      jumpTimer = setTimeout(function () {
        jumpBuffer = '';
      }, 1200);
      return;
    }

    if (e.key === 'Enter' && jumpBuffer) {
      e.preventDefault();
      var no = parseInt(jumpBuffer, 10);
      jumpBuffer = '';
      if (jumpTimer) clearTimeout(jumpTimer);
      if (!isNaN(no) && no >= 1 && no <= sections.length) {
        go(no - 1, 0, { animate: false });
      }
      return;
    }

    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'PageUp') {
      e.preventDefault();
      prev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      go(0, 0, { animate: false });
    } else if (e.key === 'End') {
      e.preventDefault();
      var last = Math.max(0, sections.length - 1);
      go(last, sections[last] ? maxStepsFor(sections[last]) : 0, { animate: false });
    } else if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      toggleNotes();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      toggleGrid();
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (!isPresenter) openPresenter();
    } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
      e.preventDefault();
      toggleBlackout();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen && document.exitFullscreen();
      }
    }
  });

  // Native Declarative Interactive Widgets (tilt, spotlight, compare, tabs, scramble, ripple, magnetic, lightbox, confetti)
  var lightboxEl = null;
  var lightboxBody = null;
  var lightboxCap = null;

  function ensureLightbox() {
    if (lightboxEl) return;
    lightboxEl = document.createElement('div');
    lightboxEl.id = 'deck-lightbox-overlay';
    lightboxEl.setAttribute('data-deck-ui', '1');
    lightboxEl.innerHTML =
      '<button type="button" id="deck-lightbox-close">닫기 (Esc)</button>' +
      '<div id="deck-lightbox-card"></div>' +
      '<div id="deck-lightbox-cap"></div>';
    document.body.appendChild(lightboxEl);
    lightboxBody = document.getElementById('deck-lightbox-card');
    lightboxCap = document.getElementById('deck-lightbox-cap');
    document.getElementById('deck-lightbox-close').addEventListener('click', function (e) {
      e.stopPropagation();
      closeLightbox();
    });
    lightboxEl.addEventListener('click', function (e) {
      if (e.target === lightboxEl) closeLightbox();
    });
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove('open');
  }

  function openLightbox(trigger) {
    ensureLightbox();
    lightboxBody.innerHTML = '';
    var src = trigger.getAttribute('data-lightbox-src');
    var targetSel = trigger.getAttribute('data-lightbox-target');
    var caption = trigger.getAttribute('data-lightbox-caption') || '';
    if (src) {
      var img = document.createElement('img');
      img.src = src;
      img.alt = caption || '확대 이미지';
      lightboxBody.appendChild(img);
    } else {
      var srcNode = targetSel ? document.querySelector(targetSel) : trigger.querySelector('svg, img') || trigger;
      if (srcNode) {
        var clone = srcNode.cloneNode(true);
        clone.removeAttribute('id');
        clone.removeAttribute('data-lightbox');
        lightboxBody.appendChild(clone);
      }
    }
    lightboxCap.textContent = caption;
    lightboxCap.style.display = caption ? 'block' : 'none';
    lightboxEl.classList.add('open');
  }

  function scrambleText(el) {
    if (!el || isStill || reducedMotion()) return;
    var finalText = el.getAttribute('data-scramble-final');
    if (finalText === null) {
      finalText = el.textContent || '';
      el.setAttribute('data-scramble-final', finalText);
    }
    if (!finalText) return;
    if (el.__scrambleTimer) clearInterval(el.__scrambleTimer);
    var glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&';
    var len = finalText.length;
    var step = 0;
    var totalSteps = Math.max(8, Math.min(18, len * 2));
    el.__scrambleTimer = setInterval(function () {
      step++;
      var ratio = step / totalSteps;
      var fixedCount = Math.floor(ratio * len);
      var out = '';
      for (var i = 0; i < len; i++) {
        var ch = finalText.charAt(i);
        if (i < fixedCount || ch === ' ' || ch === '\n') {
          out += ch;
        } else {
          out += glyphs.charAt(Math.floor(Math.random() * glyphs.length));
        }
      }
      el.textContent = out;
      if (step >= totalSteps) {
        clearInterval(el.__scrambleTimer);
        el.__scrambleTimer = null;
        el.textContent = finalText;
      }
    }, 32);
  }

  function runScrambleIn(sec) {
    if (!sec) return;
    var nodes = sec.querySelectorAll('[data-scramble]');
    for (var i = 0; i < nodes.length; i++) {
      scrambleText(nodes[i]);
    }
  }

  function spawnConfetti(anchorEl, opts) {
    if (!anchorEl || isStill || reducedMotion()) return;
    var o = opts || {};
    var r = anchorEl.getBoundingClientRect();
    var cx = r.left + r.width / 2 + (o.offsetX || 0);
    var cy = r.top + r.height / 2 + (o.offsetY || 0);
    var count = o.count || 24;
    var spread = o.spread || 150;
    var colors = ['var(--accent-2)', 'var(--ok)', 'var(--warn)', 'var(--hot)'];
    for (var i = 0; i < count; i++) {
      var bit = document.createElement('span');
      bit.className = 'ds-confetti-bit';
      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      var dist = 80 + Math.random() * spread;
      bit.style.left = cx + 'px';
      bit.style.top = cy + 'px';
      bit.style.background = colors[i % colors.length];
      bit.style.setProperty('--cx', Math.round(Math.cos(angle) * dist) + 'px');
      bit.style.setProperty('--cy', Math.round(Math.sin(angle) * dist - 40) + 'px');
      bit.style.setProperty('--cr', Math.round((Math.random() - 0.5) * 540) + 'deg');
      document.body.appendChild(bit);
      (function (elBit) {
        setTimeout(function () {
          if (elBit.parentNode) elBit.parentNode.removeChild(elBit);
        }, 1100);
      })(bit);
    }
  }

  function runAutoConfettiIn(sec) {
    if (!sec || isStill || reducedMotion()) return;
    var nodes = sec.querySelectorAll('[data-confetti="auto"]');
    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        setTimeout(function () {
          if (sections[state.index] !== sec || isStill || reducedMotion()) return;
          spawnConfetti(el, { offsetX: -120, offsetY: -10, count: 22, spread: 170 });
          setTimeout(function () {
            if (sections[state.index] !== sec || isStill || reducedMotion()) return;
            spawnConfetti(el, { offsetX: 120, offsetY: -10, count: 22, spread: 170 });
          }, 140);
        }, 380);
      })(nodes[i]);
    }
  }

  function initDeclarativeWidgets() {
    // 1. 3D Tilt Cards ([data-tilt])
    var tiltEls = stage.querySelectorAll('[data-tilt]');
    for (var t = 0; t < tiltEls.length; t++) {
      (function (el) {
        var maxDeg = parseFloat(el.getAttribute('data-tilt-deg') || '7') || 7;
        el.addEventListener('pointermove', function (e) {
          if (isStill || reducedMotion()) return;
          var r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
          var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
          el.style.setProperty('--tilt-rx', (-ny * maxDeg).toFixed(2) + 'deg');
          el.style.setProperty('--tilt-ry', (nx * maxDeg).toFixed(2) + 'deg');
          el.style.setProperty('--tilt-gx', Math.round(((nx + 1) / 2) * 100) + '%');
          el.style.setProperty('--tilt-gy', Math.round(((ny + 1) / 2) * 100) + '%');
          el.style.setProperty('--tilt-on', '1');
        });
        el.addEventListener('pointerleave', function () {
          el.style.setProperty('--tilt-rx', '0deg');
          el.style.setProperty('--tilt-ry', '0deg');
          el.style.setProperty('--tilt-on', '0');
        });
      })(tiltEls[t]);
    }

    // 2. Spotlight Bento Grid ([data-spotlight] + [data-spot-card])
    var spotContainers = stage.querySelectorAll('[data-spotlight]');
    for (var s = 0; s < spotContainers.length; s++) {
      (function (wrap) {
        wrap.addEventListener('pointermove', function (e) {
          if (isStill || reducedMotion()) return;
          var cards = wrap.querySelectorAll('[data-spot-card]');
          for (var c = 0; c < cards.length; c++) {
            var card = cards[c];
            var r = card.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            var kx = r.width / (card.offsetWidth || r.width);
            var ky = r.height / (card.offsetHeight || r.height);
            card.style.setProperty('--spot-x', Math.round((e.clientX - r.left) / kx) + 'px');
            card.style.setProperty('--spot-y', Math.round((e.clientY - r.top) / ky) + 'px');
          }
        });
        wrap.addEventListener('pointerleave', function () {
          var cards = wrap.querySelectorAll('[data-spot-card]');
          for (var c = 0; c < cards.length; c++) {
            cards[c].style.setProperty('--spot-x', '-999px');
            cards[c].style.setProperty('--spot-y', '-999px');
          }
        });
      })(spotContainers[s]);
    }

    // 3. Before / After Comparison Slider ([data-compare])
    var cmpEls = stage.querySelectorAll('[data-compare]');
    for (var cm = 0; cm < cmpEls.length; cm++) {
      (function (el) {
        var initVal = parseFloat(el.getAttribute('data-compare') || '50');
        if (isNaN(initVal)) initVal = 50;
        initVal = Math.max(5, Math.min(95, initVal));
        el.style.setProperty('--cmp', initVal + '%');
        var range = el.querySelector('.ds-compare-range');
        if (range) {
          range.value = String(initVal);
          range.addEventListener('input', function () {
            el.style.setProperty('--cmp', range.value + '%');
          });
          range.addEventListener('click', function (e) {
            e.stopPropagation();
          });
        }
      })(cmpEls[cm]);
    }

    // 4. Native Sliding / Scenario Tabs ([data-tabs])
    var tabRoots = stage.querySelectorAll('[data-tabs]');
    for (var tb = 0; tb < tabRoots.length; tb++) {
      (function (root) {
        var btns = Array.prototype.slice.call(root.querySelectorAll('[data-tab-btn]'));
        var panels = Array.prototype.slice.call(root.querySelectorAll('[data-tab-panel]'));
        function activate(key) {
          btns.forEach(function (b) {
            var on = b.getAttribute('data-tab-btn') === key;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          panels.forEach(function (p) {
            var on = p.getAttribute('data-tab-panel') === key;
            p.classList.toggle('is-on', on);
          });
        }
        btns.forEach(function (b) {
          b.addEventListener('click', function (e) {
            e.stopPropagation();
            activate(b.getAttribute('data-tab-btn') || '');
          });
        });
        var initialBtn = btns.find(function (b) { return b.classList.contains('is-on'); }) || btns[0];
        if (initialBtn) activate(initialBtn.getAttribute('data-tab-btn') || '');
      })(tabRoots[tb]);
    }

    // 5. Magnetic Buttons ([data-magnetic])
    var magEls = stage.querySelectorAll('[data-magnetic]');
    for (var m = 0; m < magEls.length; m++) {
      (function (el) {
        el.addEventListener('pointermove', function (e) {
          if (isStill || reducedMotion()) return;
          var r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var dx = Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * 0.22));
          var dy = Math.max(-7, Math.min(7, (e.clientY - (r.top + r.height / 2)) * 0.22));
          el.style.setProperty('--mag-x', dx.toFixed(1) + 'px');
          el.style.setProperty('--mag-y', dy.toFixed(1) + 'px');
        });
        el.addEventListener('pointerleave', function () {
          el.style.setProperty('--mag-x', '0px');
          el.style.setProperty('--mag-y', '0px');
        });
      })(magEls[m]);
    }

    // 6. Click Ripple ([data-ripple])
    var ripEls = stage.querySelectorAll('[data-ripple]');
    for (var rp = 0; rp < ripEls.length; rp++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (isStill || reducedMotion()) return;
          var r = el.getBoundingClientRect();
          var kx = r.width / (el.offsetWidth || r.width || 1);
          var ky = r.height / (el.offsetHeight || r.height || 1);
          var dot = document.createElement('span');
          dot.className = 'ds-ripple-dot';
          dot.style.left = Math.round((e.clientX - r.left) / kx) + 'px';
          dot.style.top = Math.round((e.clientY - r.top) / ky) + 'px';
          el.appendChild(dot);
          setTimeout(function () {
            if (dot.parentNode) dot.parentNode.removeChild(dot);
          }, 650);
        });
      })(ripEls[rp]);
    }

    // 7. Click Lightbox ([data-lightbox])
    var lbEls = stage.querySelectorAll('[data-lightbox]');
    for (var l = 0; l < lbEls.length; l++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          openLightbox(el);
        });
      })(lbEls[l]);
    }

    // 8. Click Confetti ([data-confetti])
    var cfEls = stage.querySelectorAll('[data-confetti]');
    for (var cf = 0; cf < cfEls.length; cf++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          spawnConfetti(el);
        });
      })(cfEls[cf]);
    }

    // 9. Clickable Scramble replay ([data-scramble="click"])
    var scEls = stage.querySelectorAll('[data-scramble="click"]');
    for (var sc = 0; sc < scEls.length; sc++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          scrambleText(el);
        });
      })(scEls[sc]);
    }
  }

  function initChapterNav() {
    var items = stage.querySelectorAll('.deck-chapters .ch-item');
    var list = meta && Array.isArray(meta.slides) ? meta.slides : [];
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        item.addEventListener('click', function (e) {
          e.stopPropagation();
          var label = (item.textContent || '').trim();
          if (!label) return;
          for (var j = 0; j < list.length; j++) {
            if (String(list[j].chapter || '').trim() === label) {
              go(j, 0, { animate: true });
              return;
            }
          }
        });
      })(items[i]);
    }
  }

  function animateChapterPill(nextSec, prevSec, animate) {
    if (!nextSec) return;
    var nextNav = nextSec.querySelector('.deck-chapters');
    if (!nextNav) {
      lastChapterText = '';
      return;
    }
    var toItem = nextNav.querySelector('.ch-item.is-active');
    if (!toItem) return;
    var pill = nextNav.querySelector('.ch-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'ch-pill';
      pill.setAttribute('aria-hidden', 'true');
      nextNav.insertBefore(pill, nextNav.firstChild);
    }
    nextNav.classList.add('has-pill');

    var prevActive = prevSec ? prevSec.querySelector('.deck-chapters .ch-item.is-active') : null;
    var prevText = prevActive ? (prevActive.textContent || '').trim() : lastChapterText;
    var fromItem = null;
    if (prevText) {
      var allItems = nextNav.querySelectorAll('.ch-item');
      for (var i = 0; i < allItems.length; i++) {
        if ((allItems[i].textContent || '').trim() === prevText) {
          fromItem = allItems[i];
          break;
        }
      }
    }

    var toLeft = toItem.offsetLeft;
    var toWidth = toItem.offsetWidth;
    if (animate && !isStill && !reducedMotion() && fromItem && fromItem !== toItem) {
      pill.style.transition = 'none';
      pill.style.transform = 'translateX(' + fromItem.offsetLeft + 'px)';
      pill.style.width = fromItem.offsetWidth + 'px';
      void pill.offsetWidth;
      pill.style.transition = '';
      pill.style.transform = 'translateX(' + toLeft + 'px)';
      pill.style.width = toWidth + 'px';
    } else {
      pill.style.transition = 'none';
      pill.style.transform = 'translateX(' + toLeft + 'px)';
      pill.style.width = toWidth + 'px';
      void pill.offsetWidth;
      pill.style.transition = '';
    }
    lastChapterText = (toItem.textContent || '').trim();
  }

  function resolveTrackPct(trackEl, slideIndex) {
    if (trackEl.hasAttribute('data-track-pct')) {
      var explicit = parseFloat(trackEl.getAttribute('data-track-pct'));
      if (!isNaN(explicit)) {
        return Math.max(0, Math.min(100, explicit));
      }
    }
    var mode = (trackEl.getAttribute('data-progress-track') || '').trim();
    var list = meta && Array.isArray(meta.slides) ? meta.slides : [];
    if (mode === 'chapter' && list.length > 0 && list[slideIndex]) {
      var curCh = String(list[slideIndex].chapter || '').trim();
      var unique = [];
      for (var i = 0; i < list.length; i++) {
        var ch = String(list[i].chapter || '').trim();
        if (ch && unique.indexOf(ch) === -1) unique.push(ch);
      }
      var chIdx = unique.indexOf(curCh);
      if (chIdx !== -1) {
        return unique.length <= 1 ? 100 : (chIdx / (unique.length - 1)) * 100;
      }
    }
    return sections.length <= 1 ? 100 : (slideIndex / (sections.length - 1)) * 100;
  }

  function initProgressTracks() {
    var list = meta && Array.isArray(meta.slides) ? meta.slides : [];
    var stops = stage.querySelectorAll('[data-track-stop]');
    for (var i = 0; i < stops.length; i++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          var targetCh = (el.getAttribute('data-track-stop') || '').trim();
          if (!targetCh) return;
          for (var j = 0; j < list.length; j++) {
            if (String(list[j].chapter || '').trim() === targetCh) {
              go(j, 0, { animate: true });
              return;
            }
          }
        });
      })(stops[i]);
    }
    var slideBtns = stage.querySelectorAll('[data-track-slide]');
    for (var k = 0; k < slideBtns.length; k++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          var no = parseInt(el.getAttribute('data-track-slide') || '', 10);
          if (!isNaN(no) && no >= 1 && no <= sections.length) {
            go(no - 1, 0, { animate: true });
          }
        });
      })(slideBtns[k]);
    }
  }

  function animateProgressTracks(nextSec, slideIndex, animate) {
    if (!nextSec) return;
    var tracks = nextSec.querySelectorAll('[data-progress-track]');
    if (!tracks || tracks.length === 0) return;
    var latest = null;
    for (var i = 0; i < tracks.length; i++) {
      var track = tracks[i];
      var nextPct = resolveTrackPct(track, slideIndex);
      var fill = track.querySelector('[data-track-fill]');
      var marker = track.querySelector('[data-track-marker]');
      if (animate && !isStill && !reducedMotion() && lastTrackPct !== null && Math.abs(lastTrackPct - nextPct) > 0.01) {
        if (fill) fill.style.transition = 'none';
        if (marker) marker.style.transition = 'none';
        track.style.setProperty('--track-pct', lastTrackPct.toFixed(2) + '%');
        void track.offsetWidth;
        if (fill) fill.style.transition = '';
        if (marker) marker.style.transition = '';
        track.style.setProperty('--track-pct', nextPct.toFixed(2) + '%');
      } else {
        if (fill) fill.style.transition = 'none';
        if (marker) marker.style.transition = 'none';
        track.style.setProperty('--track-pct', nextPct.toFixed(2) + '%');
        void track.offsetWidth;
        if (fill) fill.style.transition = '';
        if (marker) marker.style.transition = '';
      }
      latest = nextPct;
    }
    if (latest !== null) lastTrackPct = latest;
  }

  // Stage pointer navigation
  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    if (
      e.target &&
      typeof e.target.closest === 'function' &&
      e.target.closest(
        '[data-deck-ui], [data-interactive], [data-compare], [data-tab-btn], [data-lightbox], [data-confetti], [data-ripple], [data-scramble="click"], .ch-item, [data-track-stop], [data-track-slide], button, input, select, textarea, a, label'
      )
    ) {
      return;
    }
    if (state.gridOpen) return;
    if (e.shiftKey) prev();
    else next();
  });

  window.addEventListener('resize', function () {
    fit();
    if (state.gridOpen) fitGridThumbs();
  });
  window.addEventListener('hashchange', function () {
    var target = parseHashTarget(window.location.hash);
    if (target) {
      go(target.index, target.step, { animate: false });
    }
  });

  window.Deck = {
    state: function () {
      return {
        index: state.index,
        step: state.step,
        notesOpen: state.notesOpen,
        gridOpen: state.gridOpen,
      };
    },
    go: go,
    next: next,
    prev: prev,
    saveState: saveState,
    toggleNotes: toggleNotes,
    toggleGrid: toggleGrid,
    openPresenter: openPresenter,
    setInsets: function (ins) {
      var o = ins || {};
      fitInsets = {
        left: o.left || 0,
        top: o.top || 0,
        right: o.right || 0,
        bottom: o.bottom || 0,
      };
      fit();
    },
    cloneSlideThumb: function (idx) {
      var sec = sections[idx];
      if (!sec) return null;
      return cloneSectionStatic(sec, maxStepsFor(sec));
    },
    meta: function () {
      return meta;
    },
    activeSection: function () {
      return sections[state.index] || null;
    },
    refreshSvgLabels: initSvgLabels,
  };

  // Boot sequence
  hydrateAssets();
  fit();
  fontsGate().then(function () {
    initRoutes();
    try {
      initDeclarativeWidgets();
    } catch (_) {}
    try {
      initChapterNav();
    } catch (_) {}
    try {
      initProgressTracks();
    } catch (_) {}
    initSvgLabels();
    if (typeof MutationObserver === 'function') {
      var themeObs = new MutationObserver(function () {
        initSvgLabels();
      });
      themeObs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-visual', 'style'],
      });
    }
    var target = restoreInitialTarget();
    go(target.index, target.step, { animate: !isStill, fromSync: true });
    document.documentElement.classList.remove('booting');
    document.documentElement.dataset.deckReady = '1';
    if (isPresenter) {
      var hello = { __deckSync: true, type: 'hello' };
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(hello, '*');
        } catch (_) {}
      }
      if (bc) {
        try {
          bc.postMessage(hello);
        } catch (_) {}
      }
    }
  });
})();
