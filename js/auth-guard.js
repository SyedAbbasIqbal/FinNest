const AuthGuard = (() => {
  let currentUser = null;

  async function requireAuth() {
    const { data: { session } } =
      await window.supabaseClient.auth.getSession();

    if (!session?.user) {
      window.location.replace('index.html');
      return null;
    }

    currentUser = session.user;

    window.supabaseClient.auth.onAuthStateChange(
      (_event, updatedSession) => {
        if (!updatedSession?.user) {
          window.location.replace('index.html');
        } else {
          currentUser = updatedSession.user;
        }
      }
    );

    return session.user;
  }

  async function redirectIfAuthenticated() {
    const { data: { session } } =
      await window.supabaseClient.auth.getSession();

    if (session?.user) {
      window.location.replace('dashboard.html');
      return true;
    }

    return false;
  }

  function getUser() {
    return currentUser;
  }

  return {
    requireAuth,
    redirectIfAuthenticated,
    getUser
  };
})();