const Nav = (() => {

  function closeMenu(toggle, menu, overlay) {
    toggle.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
    overlay?.classList.remove('open');
    document.body.style.overflow = '';
  }

  function openMenu(toggle, menu, overlay) {
    toggle.setAttribute('aria-expanded', 'true');
    menu.classList.add('open');
    overlay?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function render(activePage) {
    const container = document.getElementById('app-nav');

    if (!container) return;

    const pages = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: 'dashboard.html'
      },
      {
        id: 'expenses',
        label: 'Expenses',
        href: 'expenses.html'
      },
      {
        id: 'reports',
        label: 'Reports',
        href: 'reports.html'
      },
      {
        id: 'personal-vault',
        label: '🔒 Personal Vault',
        href: 'personal-vault.html'
      }
    ];

    container.innerHTML = `
      <nav class="app-nav" aria-label="Main navigation">

        <div class="container nav-inner">

          <a href="dashboard.html" class="nav-brand">
            <span class="nav-brand-icon">💰</span>
            <span>FinNest</span>
          </a>

          <button
            id="nav-toggle"
            class="nav-toggle"
            aria-label="Toggle menu"
            aria-expanded="false">

            <span class="nav-toggle-bar"></span>
            <span class="nav-toggle-bar"></span>
            <span class="nav-toggle-bar"></span>

          </button>

          <div id="nav-menu" class="nav-menu">

            <div class="nav-links">

              ${pages.map((page) => `
                <a
                  href="${page.href}"
                  class="nav-link ${page.id === activePage ? 'active' : ''}"
                  data-page="${page.id}">
                  ${page.label}
                </a>
              `).join('')}

            </div>

            <div class="nav-actions">

              <span
                id="user-email"
                class="user-email">
              </span>

              <button
                id="theme-toggle"
                class="btn btn-ghost"
                aria-label="Toggle dark mode">

                <span class="theme-icon">🌙</span>

              </button>

              <button
                id="logout-btn"
                class="btn btn-secondary btn-sm">

                Logout

              </button>

            </div>

          </div>

        </div>

      </nav>

      <div
        id="nav-overlay"
        class="nav-overlay"
        aria-hidden="true">
      </div>
    `;

    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');
    const overlay = document.getElementById('nav-overlay');

    toggle.addEventListener('click', () => {

      const isOpen =
        toggle.getAttribute('aria-expanded') === 'true';

      if (isOpen) {
        closeMenu(toggle, menu, overlay);
      } else {
        openMenu(toggle, menu, overlay);
      }

    });

    overlay.addEventListener(
      'click',
      () => closeMenu(toggle, menu, overlay)
    );

    menu.querySelectorAll('.nav-link').forEach((link) => {

      link.addEventListener(
        'click',
        () => closeMenu(toggle, menu, overlay)
      );

    });

    Theme.init();

  }

  return {
    render
  };

})();