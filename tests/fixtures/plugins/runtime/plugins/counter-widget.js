window.DeckPlugins = window.DeckPlugins || {};
window.DeckPlugins['counter-widget'] = {
  mount(sectionEl, api) {
    const logEl = sectionEl.querySelector('[data-plugin-log]');
    if (logEl) logEl.textContent = 'mounted';
    window.__PLUGIN_API_OK__ = Boolean(api && typeof api.go === 'function');
  },
  onStep(sectionEl, step) {
    const logEl = sectionEl.querySelector('[data-plugin-log]');
    if (logEl) {
      const prev = logEl.textContent || '';
      logEl.textContent = prev ? prev + '|step:' + step : 'step:' + step;
    }
  },
  unmount() {
    window.__PLUGIN_UNMOUNTED__ = true;
    document.body.dataset.unmounted = '1';
  },
};
