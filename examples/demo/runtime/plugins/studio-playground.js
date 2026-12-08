window.DeckPlugins = window.DeckPlugins || {};
window.DeckPlugins['studio-playground'] = {
  mount(sec) {
    const scenarios = {
      report: {
        label: '실적·KPI 보고',
        baseTimeMin: 12,
        kbPerSlide: 8,
        bars: [42, 64, 78, 92],
        rec: '.dr 추세선 + data-count 카운트업 + 의미 4색',
      },
      arch: {
        label: '기술 아키텍처',
        kbPerSlide: 11,
        baseTimeMin: 16,
        bars: [55, 86, 72, 96],
        rec: '.flow-dash 통신 흐름 + animateMotion 패킷 + Z 2× 줌',
      },
      pitch: {
        label: '제품·전략 피치',
        kbPerSlide: 14,
        baseTimeMin: 20,
        bars: [48, 70, 88, 98],
        rec: '.hero-wedge 표지 + .morph-card + ROI 슬라이더',
      },
    };

    let curKey = 'report';
    let hasInteracted = false;
    const tabBtns = Array.from(sec.querySelectorAll('[data-scenario]'));
    const rangeEl = sec.querySelector('[data-slide-count]');
    const slideBadgeEl = sec.querySelector('[data-slide-count-val]');
    const kpiTimeEl = sec.querySelector('[data-kpi-time]');
    const kpiKbEl = sec.querySelector('[data-kpi-kb]');
    const kpiRecEl = sec.querySelector('[data-kpi-rec]');
    const titleEl = sec.querySelector('[data-chart-title]');
    const trendEls = Array.from(sec.querySelectorAll('[data-trend-line]'));
    const trendDots = Array.from(sec.querySelectorAll('[data-trend-dot]'));
    const barRects = Array.from(sec.querySelectorAll('[data-bar-idx]'));
    const barVals = Array.from(sec.querySelectorAll('[data-bar-val]'));

    function render() {
      const cfg = scenarios[curKey] || scenarios.report;
      const slides = Math.max(4, Math.min(24, Number((rangeEl && rangeEl.value) || 8)));
      const scale = slides / 8;

      if (slideBadgeEl) slideBadgeEl.textContent = slides + '장';
      if (kpiTimeEl) kpiTimeEl.textContent = Math.round(cfg.baseTimeMin * (0.45 + scale * 0.55)) + '분';
      if (kpiKbEl) kpiKbEl.textContent = Math.round(48 + slides * cfg.kbPerSlide) + ' KB';
      if (kpiRecEl) kpiRecEl.textContent = cfg.rec;
      if (titleEl) titleEl.textContent = cfg.label + ' (' + slides + '장 시뮬레이션)';

      tabBtns.forEach((btn) => {
        btn.classList.toggle('is-on', btn.getAttribute('data-scenario') === curKey);
      });

      const pts = [];
      const xs = [162, 332, 502, 672];
      for (let i = 0; i < 4; i++) {
        const bonus = Math.round((slides - 8) * (i === 3 ? 0.5 : 0.2));
        const pct = Math.max(20, Math.min(100, cfg.bars[i] + bonus));
        const h = Math.round((pct / 100) * 250);
        const ty = 380 - h - 10;
        if (barRects[i]) {
          if (hasInteracted) barRects[i].style.setProperty('--d', '0ms');
          barRects[i].style.setProperty('--bar-scale', (pct / 100).toFixed(3));
        }
        if (barVals[i]) {
          barVals[i].textContent = pct + '%';
          if (hasInteracted) barVals[i].style.setProperty('--d', '0ms');
          barVals[i].style.setProperty('--val-y', -(h + 36) + 'px');
        }
        if (trendDots[i]) {
          trendDots[i].setAttribute('cy', String(ty));
        }
        pts.push((i === 0 ? 'M' : 'L') + xs[i] + ' ' + ty);
      }
      const nextD = pts.join(' ');
      trendEls.forEach((p) => {
        p.setAttribute('d', nextD);
      });
    }

    const cleanups = [];
    tabBtns.forEach((btn) => {
      const handler = (e) => {
        e.stopPropagation();
        hasInteracted = true;
        curKey = btn.getAttribute('data-scenario') || 'report';
        render();
      };
      btn.addEventListener('click', handler);
      cleanups.push(() => btn.removeEventListener('click', handler));
    });

    if (rangeEl) {
      const onInput = () => {
        hasInteracted = true;
        render();
      };
      const onClick = (e) => e.stopPropagation();
      rangeEl.addEventListener('input', onInput);
      rangeEl.addEventListener('click', onClick);
      cleanups.push(() => {
        rangeEl.removeEventListener('input', onInput);
        rangeEl.removeEventListener('click', onClick);
      });
    }

    render();
    sec.__playgroundCleanups = cleanups;
  },
  onStep(sec, step) {
    const btns = Array.from(sec.querySelectorAll('[data-scenario]'));
    const order = ['report', 'arch', 'pitch'];
    const want = order[Math.min(order.length - 1, step)];
    const btn = btns.find((b) => b.getAttribute('data-scenario') === want);
    if (btn && step > 0) btn.click();
  },
  unmount(sec) {
    (sec.__playgroundCleanups || []).forEach((fn) => fn());
    sec.__playgroundCleanups = [];
  },
};
