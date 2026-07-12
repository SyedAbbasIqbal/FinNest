const Theme = (() => {
  const STORAGE_KEY = 'finnest-theme';

  function getPreferredTheme() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    updateIcons(theme);
    localStorage.setItem(STORAGE_KEY, theme);
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  function updateIcons(theme) {
    document.querySelectorAll('.theme-icon').forEach((icon) => {
      icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    });
  }

  function toggle() {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  function init() {
    applyTheme(getPreferredTheme());
    document.getElementById('theme-toggle')?.addEventListener('click', toggle);
    document.getElementById('auth-theme-toggle')?.addEventListener('click', toggle);
  }

  function getChartColors() {
    const style = getComputedStyle(document.documentElement);
    return {
      bar: style.getPropertyValue('--chart-bar').trim(),
      line: style.getPropertyValue('--chart-line').trim(),
      grid: style.getPropertyValue('--chart-grid').trim(),
      text: style.getPropertyValue('--chart-text').trim(),
    };
  }

  return { init, toggle, getChartColors };
})();
