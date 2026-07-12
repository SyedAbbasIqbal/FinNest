const PersonalVault = (() => {

  async function loadVaults() {

    const container = document.getElementById("vault-container");

    container.innerHTML = `
    <div class="empty-state">
        <div class="empty-state-icon">⏳</div>
        <p>Loading Vaults...</p>
    </div>
    `;

    const {
      data: { user }
    } = await window.supabaseClient.auth.getUser();

    if (!user) {
      container.innerHTML = "<p>User not found.</p>";
      return;
    }

    const { data, error } = await window.supabaseClient
      .from("expense_vaults")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      container.innerHTML = "Failed to load vaults.";
      return;
    }

    if (!data || data.length === 0) {

      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📁</div>
          <p>No vaults created yet.</p>
        </div>
      `;

      return;
    }

    container.innerHTML = data.map(vault => `
      <div class="vault-card">

        <div class="vault-icon">📁</div>

        <div class="vault-title">
          ${Utils.escapeHtml(vault.vault_name)}
        </div>

        <div class="vault-sub">
          Created :
          ${new Date(vault.created_at).toLocaleDateString("en-IN")}
        </div>

        <button
          class="btn btn-primary open-btn"
          data-id="${vault.id}">
          Open
        </button>

      </div>
    `).join("");

    document.querySelectorAll(".open-btn").forEach(button => {

      button.addEventListener("click", () => {

        const vaultId = button.dataset.id;

        window.location.href = `vault.html?id=${vaultId}`;

      });

    });

  }

  async function createVault() {

    const vaultName = prompt("Enter Vault Name");

    if (!vaultName || !vaultName.trim()) {
      return;
    }

    const {
      data: { user }
    } = await window.supabaseClient.auth.getUser();

    if (!user) {
      alert("User not found");
      return;
    }

    const { error } = await window.supabaseClient
      .from("expense_vaults")
      .insert([
        {
          user_id: user.id,
          vault_name: vaultName.trim()
        }
      ]);

    if (error) {
      console.error(error);
      alert(error.message);
      return;
    }

    await loadVaults();
    alert("Vault created successfully!");

  }

  async function init() {

    Nav.render("personal-vault");

    await Auth.initAppPage();

    await loadVaults();

    document
      .getElementById("create-vault-btn")
      ?.addEventListener("click", createVault);

    console.log("Personal Vault Loaded");

  }

  return {
    init
  };

})();

document.addEventListener("DOMContentLoaded", () => {
  PersonalVault.init();
});