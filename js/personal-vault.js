
const PersonalVault = (() => {

  async function loadVaults() {
    const container = document.getElementById("vault-container");

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⏳</div>
        <p>Loading Vaults...</p>
      </div>
    `;

    try {
      const {
        data: { user },
        error: authError
      } = await window.supabaseClient.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in to view your vaults.");
      }

      const { data, error } = await window.supabaseClient
        .from("expense_vaults")
        .select("id, vault_name, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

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
            Created:
            ${vault.created_at
              ? new Date(vault.created_at).toLocaleDateString("en-IN")
              : "-"}
          </div>

          <button
            class="btn btn-primary open-btn"
            data-id="${Utils.escapeHtml(vault.id)}">
            Open Vault
          </button>
        </div>
      `).join("");

    } catch (error) {
      console.error("Load vaults error:", error);
      container.innerHTML = `
        <div class="empty-state">
          <p>Failed to load vaults.</p>
          <p>${Utils.escapeHtml(error.message)}</p>
        </div>
      `;
    }
  }

  async function createVault() {
    const vaultName = prompt("Enter Vault Name");

    if (!vaultName || !vaultName.trim()) return;

    const button = document.getElementById("create-vault-btn");
    if (button) button.disabled = true;

    try {
      const {
        data: { user },
        error: authError
      } = await window.supabaseClient.auth.getUser();

      if (authError || !user) {
        throw new Error("User not found. Please sign in again.");
      }

      const { error } = await window.supabaseClient
        .from("expense_vaults")
        .insert([{
          user_id: user.id,
          vault_name: vaultName.trim()
        }]);

      if (error) throw error;

      await loadVaults();
      alert("Vault created successfully!");

    } catch (error) {
      console.error("Create vault error:", error);
      alert(error.message || "Unable to create vault.");
    } finally {
      if (button) button.disabled = false;
    }
  }

  function bindEvents() {
    document
      .getElementById("create-vault-btn")
      ?.addEventListener("click", createVault);

    document
      .getElementById("vault-container")
      ?.addEventListener("click", event => {
        const button = event.target.closest(".open-btn");
        if (!button) return;

        const vaultId = button.dataset.id;
        if (!vaultId) return;

        window.location.href =
          `vault.html?id=${encodeURIComponent(vaultId)}`;
      });
  }

  async function init() {
    Nav.render("personal-vault");

    await Auth.initAppPage();

    bindEvents();
    await loadVaults();

    console.log("Personal Vault Loaded");
  }

  return { init };

})();

document.addEventListener("DOMContentLoaded", () => {
  PersonalVault.init();
});
