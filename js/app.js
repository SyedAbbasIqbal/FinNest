const App = (() => {
  function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay) return;
    overlay.classList.toggle('hidden', !show);
    overlay.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function init() {
    if (typeof SUPABASE_URL === 'undefined' || SUPABASE_URL.includes('your-project-id')) {
      console.warn('FinNest: Configure js/config.js with your Supabase credentials.');
    }
    Theme.init();
  }

  return { showLoading, init };
})();

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
