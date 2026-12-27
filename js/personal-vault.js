
const PersonalVault = (() => {

  async function getCurrentUser() {
    const {
      data: { user },
      error
    } = await window.supabaseClient.auth.getUser();

    if (error || !user) {
      throw new Error("Please sign in to continue.");
    }

    return user;
  }

  async function loadVaults() {
    const container = document.getElementById("vault-container");
    if (!container) return;

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⏳</div>
        <p>Loading Vaults...</p>
      </div>
    `;

    try {
      const user = await getCurrentUser();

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

          <button
            class="btn delete-vault-btn"
            data-id="${Utils.escapeHtml(vault.id)}"
            data-name="${Utils.escapeHtml(vault.vault_name)}"
            style="background:#dc2626;color:white;margin-top:8px;">
            Delete Vault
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
      const user = await getCurrentUser();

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

  async function deleteVault(vaultId, vaultName, button) {
    const confirmed = confirm(
      `Are you sure you want to permanently delete "${vaultName}"?\n\nAll expenses inside this vault will also be permanently deleted. This action cannot be undone.`
    );

    if (!confirmed) return;

    const password = prompt(
      "Enter your account password to confirm vault deletion:"
    );

    if (password === null) return;

    if (!password.trim()) {
      alert("Password is required.");
      return;
    }

    if (button) button.disabled = true;

    try {
      const user = await getCurrentUser();

      if (!user.email) {
        throw new Error("Your account email could not be found.");
      }

      // Verify the user's password.
      const { error: passwordError } =
        await window.supabaseClient.auth.signInWithPassword({
          email: user.email,
          password: password
        });

      if (passwordError) {
        throw new Error("Incorrect password. Vault was not deleted.");
      }

      // First delete all expenses belonging to this vault.
      const { error: expensesError } = await window.supabaseClient
        .from("vault_expenses")
        .delete()
        .eq("vault_id", vaultId)
        .eq("user_id", user.id);

      if (expensesError) {
        throw new Error(
          "Could not delete vault expenses. The vault was not deleted. " +
          expensesError.message
        );
      }

      // Only after expense deletion succeeds, delete the vault.
      const { data: deletedVault, error: vaultError } =
        await window.supabaseClient
          .from("expense_vaults")
          .delete()
          .eq("id", vaultId)
          .eq("user_id", user.id)
          .select("id");

      if (vaultError) {
        throw new Error(
          "Expenses were deleted, but the vault could not be deleted. " +
          vaultError.message
        );
      }

      if (!deletedVault || deletedVault.length === 0) {
        throw new Error(
          "Vault was not deleted. It may not exist or you may not have permission."
        );
      }

      alert("Vault and its expenses deleted successfully!");

      await loadVaults();

    } catch (error) {
      console.error("Delete vault error:", error);
      alert(error.message || "Unable to delete vault.");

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

        const deleteButton = event.target.closest(".delete-vault-btn");

        if (deleteButton) {
          event.preventDefault();
          event.stopPropagation();

          deleteVault(
            deleteButton.dataset.id,
            deleteButton.dataset.name,
            deleteButton
          );

          return;
        }

        const openButton = event.target.closest(".open-btn");

        if (!openButton) return;

        const vaultId = openButton.dataset.id;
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
