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
  var presenterWin = null;
  var gridBuilt = false;
  var savedPrintState = null;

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
  hud.innerHTML = '<div id="deck-hud-bar"></div><div id="deck-hud-counter"></div>';
  document.body.appendChild(hud);
  var hudBar = document.getElementById('deck-hud-bar');
  var hudCounter = document.getElementById('deck-hud-counter');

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
    '<div id="deck-grid-head"><span>슬라이드 점프 그리드 (G / Esc 닫기)</span><span id="deck-grid-count"></span></div>' +
    '<div id="deck-grid-items"></div>';
  document.body.appendChild(gridPanel);
  var gridItems = document.getElementById('deck-grid-items');
  var gridCount = document.getElementById('deck-grid-count');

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
            if (lnk.classList.contains('cm') || lnk.classList.contains('cm-loop')) {
              lnk.style.setProperty('--cm-ms', ms + 150 + 'ms');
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

  function unmountActivePlugin() {
    if (!mountedPlugin) return;
    try {
      if (typeof mountedPlugin.plugin.unmount === 'function') {
        mountedPlugin.plugin.unmount(mountedPlugin.sec);
      }
    } catch (_) {}
    mountedPlugin = null;
  }

  function mountPluginIfNeeded(sec) {
    if (!sec) return;
    var name = sec.getAttribute('data-plugin');
    if (!name) return;
    var reg = window.DeckPlugins;
    var plugin = reg && reg[name];
    if (!plugin) return;
    mountedPlugin = { sec: sec, name: name, plugin: plugin };
    try {
      if (typeof plugin.mount === 'function') {
        plugin.mount(sec, window.Deck);
      }
    } catch (_) {}
  }

  function notifyPluginStep(sec, step) {
    if (!mountedPlugin || mountedPlugin.sec !== sec) return;
    try {
      if (typeof mountedPlugin.plugin.onStep === 'function') {
        mountedPlugin.plugin.onStep(sec, step);
      }
    } catch (_) {}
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
      for (var idx = 0; idx < sections.length; idx++) {
        if (idx !== nextIndex) {
          var leaving = sections[idx];
          leaving.classList.remove('active');
          var prevGos = leaving.querySelectorAll('[data-go]');
          for (var pg = 0; pg < prevGos.length; pg++) {
            try {
              if (typeof prevGos[pg].endElement === 'function') prevGos[pg].endElement();
            } catch (_) {}
          }
          var prevRuns = leaving.querySelectorAll('.mv.run, .mvg.run');
          for (var pr = 0; pr < prevRuns.length; pr++) {
            prevRuns[pr].classList.remove('run');
          }
        }
      }
      state.index = nextIndex;
      state.step = nextStep;

      document.documentElement.classList.add('no-anim');
      apply(nextSec, -1, -1, false);
      void nextSec.offsetWidth;
      nextSec.classList.add('active');
      mountPluginIfNeeded(nextSec);

      if (animate) {
        document.documentElement.classList.remove('no-anim');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (state.index === nextIndex) {
              apply(nextSec, nextStep, -1, true);
              notifyPluginStep(nextSec, nextStep);
              window.dispatchEvent(new CustomEvent('deck:statechange'));
            }
          });
        });
      } else {
        apply(nextSec, nextStep, -1, false);
        notifyPluginStep(nextSec, nextStep);
        requestAnimationFrame(function () {
          document.documentElement.classList.remove('no-anim');
          window.dispatchEvent(new CustomEvent('deck:statechange'));
        });
      }
    } else {
      state.step = nextStep;
      if (animate) {
        apply(nextSec, nextStep, prevStep, true);
        notifyPluginStep(nextSec, nextStep);
        window.dispatchEvent(new CustomEvent('deck:statechange'));
      } else {
        document.documentElement.classList.add('no-anim');
        apply(nextSec, nextStep, prevStep, false);
        notifyPluginStep(nextSec, nextStep);
        requestAnimationFrame(function () {
          document.documentElement.classList.remove('no-anim');
          window.dispatchEvent(new CustomEvent('deck:statechange'));
        });
      }
    }

    updateHash();
    updateHudAndNotes();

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

  // Stage pointer navigation
  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-deck-ui]')) {
      return;
    }
    if (state.gridOpen) return;
    if (e.shiftKey) prev();
    else next();
  });

  window.addEventListener('resize', fit);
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
  };

  // Boot sequence
  hydrateAssets();
  fit();
  fontsGate().then(function () {
    initRoutes();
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
