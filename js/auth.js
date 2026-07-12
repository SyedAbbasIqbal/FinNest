const Auth = (() => {
  function showError(elementId, message) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('hidden', !message);
  }

  function switchTab(tab) {
    const isLogin = tab === 'login';
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (!tabLogin || !tabRegister) return;

    tabLogin.classList.toggle('active', isLogin);
    tabRegister.classList.toggle('active', !isLogin);
    tabLogin.setAttribute('aria-selected', isLogin);
    tabRegister.setAttribute('aria-selected', !isLogin);
    loginForm.classList.toggle('hidden', !isLogin);
    registerForm.classList.toggle('hidden', isLogin);

    showError('login-error', '');
    showError('register-error', '');

    document.getElementById('register-success')?.classList.add('hidden');
  }

  async function handleLogin(e) {
    e.preventDefault();

    showError('login-error', '');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      App.showLoading(true);

      const { error } =
        await window.supabaseClient.auth.signInWithPassword({
          email,
          password
        });

      App.showLoading(false);

      if (error) {
        showError('login-error', error.message);
        return;
      }

      window.location.href = 'dashboard.html';
    } catch (err) {
      App.showLoading(false);
      showError('login-error', err.message);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();

    showError('register-error', '');
    document.getElementById('register-success')?.classList.add('hidden');

    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirm = document.getElementById('register-confirm').value;

    if (password !== confirm) {
      showError('register-error', 'Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      showError('register-error', 'Password must be at least 6 characters.');
      return;
    }

    try {
      App.showLoading(true);

      const { data, error } =
        await window.supabaseClient.auth.signUp({
          email,
          password
        });

      App.showLoading(false);

      if (error) {
        showError('register-error', error.message);
        return;
      }

      if (data.session) {
        window.location.href = 'dashboard.html';
        return;
      }

      const successEl = document.getElementById('register-success');

      if (successEl) {
        successEl.textContent =
          'Account created successfully. Please check your email.';
        successEl.classList.remove('hidden');
      }

      switchTab('login');
    } catch (err) {
      App.showLoading(false);
      showError('register-error', err.message);
    }
  }

  async function handleLogout() {
    try {
      App.showLoading(true);

      await window.supabaseClient.auth.signOut();

      App.showLoading(false);

      window.location.href = 'index.html';
    } catch (err) {
      App.showLoading(false);
      console.error(err);
    }
  }

  function setUserEmail(email) {
    const el = document.getElementById('user-email');
    if (el) {
      el.textContent = email || '';
    }
  }

  async function initLoginPage() {
    const redirected = await AuthGuard.redirectIfAuthenticated();

    if (redirected) return;

    document
      .getElementById('tab-login')
      ?.addEventListener('click', () => switchTab('login'));

    document
      .getElementById('tab-register')
      ?.addEventListener('click', () => switchTab('register'));

    document
      .getElementById('login-form')
      ?.addEventListener('submit', handleLogin);

    document
      .getElementById('register-form')
      ?.addEventListener('submit', handleRegister);
  }
  async function initAppPage() {
  const user = await AuthGuard.requireAuth();

  if (!user) return;

  setUserEmail(user.email);

  document
    .getElementById('logout-btn')
    ?.addEventListener('click', handleLogout);
}

  function getUser() {
    return AuthGuard.getUser();
  }

  return {
    initLoginPage,
    initAppPage,
    getUser,
    setUserEmail
  };
})();