
const Vault = (() => {
  let currentUser = null;
  let currentVaultId = null;
  let currentVaultName = "Personal Vault";
  let allExpenses = [];
  let filteredExpenses = [];
  let selectedPreset = "all";
  let pendingDeleteId = null;

  // Temporary selection only. Nothing here changes the database.
  let selectedExpenseIds = new Set();

  const $ = (id) => document.getElementById(id);

  function todayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDate(date) {
    if (!date) return "-";
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN");
  }

  function escapeHtml(value) {
    if (window.Utils?.escapeHtml) {
      return Utils.escapeHtml(String(value ?? ""));
    }

    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function showModal(id) {
    $(id)?.classList.remove("hidden");
  }

  function hideModal(id) {
    $(id)?.classList.add("hidden");
  }

  function showError(message, elementId) {
    const el = $(elementId);
    if (!el) return;
    el.textContent = message;
    el.classList.remove("hidden");
  }

  function clearError(elementId) {
    const el = $(elementId);
    if (!el) return;
    el.textContent = "";
    el.classList.add("hidden");
  }

  function getDateRange(preset) {
    const today = new Date();
    const end = todayString();

    if (preset === "all") return null;

    if (preset === "today") {
      return { from: end, to: end };
    }

    if (preset === "week") {
      const start = new Date(today);
      const day = start.getDay();
      const diff = day === 0 ? 6 : day - 1;
      start.setDate(start.getDate() - diff);

      const from = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
      return { from, to: end };
    }

    if (preset === "month") {
      const from = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
      return { from, to: end };
    }

    if (preset === "year") {
      return { from: `${today.getFullYear()}-01-01`, to: end };
    }

    return null;
  }

  async function loadVault() {
    const { data, error } = await window.supabaseClient
      .from("expense_vaults")
      .select("id, vault_name")
      .eq("id", currentVaultId)
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error("Vault not found or you do not have permission to access it.");
    }

    currentVaultName = data.vault_name || "Personal Vault";
    $("vault-title").textContent = currentVaultName;
    document.title = `${currentVaultName} | FinNest`;
  }

  async function fetchExpenses() {
    const { data, error } = await window.supabaseClient
      .from("vault_expenses")
      .select("*")
      .eq("vault_id", currentVaultId)
      .eq("user_id", currentUser.id)
      .order("expense_date", { ascending: false });

    if (error) throw error;

    allExpenses = data || [];

    // Remove IDs that no longer exist, for example after a real deletion.
    const existingIds = new Set(
      allExpenses.map(exp => String(exp.id))
    );

    selectedExpenseIds = new Set(
      [...selectedExpenseIds].filter(id => existingIds.has(id))
    );

    applyFilters();
  }

  function applyFilters() {
    const search = ($("search-input")?.value || "")
      .trim()
      .toLowerCase();

    let range = getDateRange(selectedPreset);

    if (selectedPreset === "custom") {
      range = {
        from: $("date-from")?.value || "",
        to: $("date-to")?.value || ""
      };
    }

    filteredExpenses = allExpenses.filter(exp => {
      const name = String(exp.name || "").toLowerCase();
      const description = String(exp.description || "").toLowerCase();

      const matchesSearch =
        !search || name.includes(search) || description.includes(search);

      const date = exp.expense_date || "";

      const matchesDate = !range || (
        (!range.from || date >= range.from) &&
        (!range.to || date <= range.to)
      );

      return matchesSearch && matchesDate;
    });

    renderExpenses();
    updateSummary();
    updateSelectionPanel();
  }

  // Creates the temporary analysis panel without editing your HTML or CSS files.
  function createSelectionPanel() {
    if ($("vault-selection-panel")) return;

    const anchor =
      $("expenses-tbody")?.closest(".vault-expenses-section") ||
      $("expenses-tbody")?.closest("section") ||
      $("expenses-tbody")?.parentElement?.parentElement;

    if (!anchor) {
      console.warn("Could not find the expenses section for the selection panel.");
      return;
    }

    const panel = document.createElement("section");
    panel.id = "vault-selection-panel";
    panel.style.cssText = `
      display:none;
      margin:16px 0;
      padding:18px;
      border:1px solid var(--border-color, #ddd);
      border-radius:12px;
      background:var(--card-bg, #fff);
    `;

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <h3 style="margin:0 0 5px;">📊 Expense Selection Analysis</h3>
          <p style="margin:0;font-size:13px;opacity:.75;">
            Temporary analysis only. Your original expenses are unchanged.
          </p>
        </div>
        <button type="button" id="selection-clear"
          class="btn btn-secondary btn-sm">
          Clear Selection
        </button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin:16px 0;">
        <div style="padding:12px;border-radius:8px;background:var(--bg-secondary,#f3f4f6);">
          <small>Selected Total</small>
          <strong id="selection-total" style="display:block;margin-top:5px;">₹0.00</strong>
        </div>
        <div style="padding:12px;border-radius:8px;background:var(--bg-secondary,#f3f4f6);">
          <small>Selected Expenses</small>
          <strong id="selection-count" style="display:block;margin-top:5px;">0</strong>
        </div>
        <div style="padding:12px;border-radius:8px;background:var(--bg-secondary,#f3f4f6);">
          <small>Average Expense</small>
          <strong id="selection-average" style="display:block;margin-top:5px;">₹0.00</strong>
        </div>
      </div>

      <div style="margin-top:14px;">
        <h4 style="margin:0 0 10px;">Spending Breakdown</h4>
        <div id="selection-breakdown"></div>
      </div>

      <div style="margin-top:16px;">
        <h4 style="margin:0 0 10px;">Selected Expenses</h4>
        <div id="selection-items"></div>
      </div>
    `;

    anchor.parentNode.insertBefore(panel, anchor);
  }

  function getSelectedExpenses() {
    return allExpenses.filter(exp =>
      selectedExpenseIds.has(String(exp.id))
    );
  }

  function updateSelectionPanel() {
    const panel = $("vault-selection-panel");
    if (!panel) return;

    const selected = getSelectedExpenses();

    if (!selected.length) {
      panel.style.display = "none";
      return;
    }

    panel.style.display = "block";

    const total = selected.reduce(
      (sum, exp) => sum + Number(exp.amount || 0),
      0
    );

    const average = total / selected.length;

    $("selection-total").textContent = formatCurrency(total);
    $("selection-count").textContent = selected.length;
    $("selection-average").textContent = formatCurrency(average);

    // Group by expense name because the current expense schema has no category field.
    const groups = {};

    selected.forEach(exp => {
      const name = String(exp.name || "Unnamed Expense");
      groups[name] = (groups[name] || 0) + Number(exp.amount || 0);
    });

    const breakdown = Object.entries(groups)
      .sort((a, b) => b[1] - a[1]);

    const maxAmount = Math.max(
      ...breakdown.map(item => item[1]),
      1
    );

    $("selection-breakdown").innerHTML = breakdown.map(([name, amount]) => {
      const percentage = Math.max(0, (amount / maxAmount) * 100);

      return `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:5px;">
            <span>${escapeHtml(name)}</span>
            <strong>${escapeHtml(formatCurrency(amount))}</strong>
          </div>
          <div style="height:8px;background:var(--bg-secondary,#e5e7eb);border-radius:20px;overflow:hidden;">
            <div style="height:100%;width:${percentage}%;background:var(--primary-color,#2563eb);border-radius:20px;"></div>
          </div>
        </div>
      `;
    }).join("");

    $("selection-items").innerHTML = selected.map(exp => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--border-color,#ddd);">
        <div style="min-width:0;">
          <strong>${escapeHtml(exp.name)}</strong>
          <small style="display:block;opacity:.7;">
            ${escapeHtml(formatDate(exp.expense_date))}
          </small>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <strong>${escapeHtml(formatCurrency(exp.amount))}</strong>
          <button type="button"
            class="btn btn-secondary btn-sm"
            data-selection-remove="${escapeHtml(exp.id)}">
            Remove
          </button>
        </div>
      </div>
    `).join("");
  }

  function renderExpenses() {
    const tbody = $("expenses-tbody");
    const cards = $("expense-cards");
    const empty = $("empty-state");
    const count = $("expense-count");

    count.textContent =
      `${filteredExpenses.length} ${filteredExpenses.length === 1 ? "expense" : "expenses"}`;

    if (!filteredExpenses.length) {
      tbody.innerHTML = "";
      cards.innerHTML = "";
      empty.classList.remove("hidden");

      $("empty-state-message").textContent =
        allExpenses.length === 0
          ? "No expenses have been added to this vault yet."
          : "No expenses match your search or date filter.";

      return;
    }

    empty.classList.add("hidden");

    tbody.innerHTML = filteredExpenses.map(exp => {
      const isSelected = selectedExpenseIds.has(String(exp.id));

      return `
        <tr>
          <td>${escapeHtml(formatDate(exp.expense_date))}</td>
          <td>
            <label style="display:flex;align-items:center;gap:8px;">
              <input
                type="checkbox"
                class="expense-selection-checkbox"
                data-selection-id="${escapeHtml(exp.id)}"
                ${isSelected ? "checked" : ""}
                aria-label="Select ${escapeHtml(exp.name)}">
              <strong>${escapeHtml(exp.name)}</strong>
            </label>
          </td>
          <td class="vault-amount">${escapeHtml(formatCurrency(exp.amount))}</td>
          <td>
            <div class="vault-description" title="${escapeHtml(exp.description || "")}">
              ${escapeHtml(exp.description || "-")}
            </div>
          </td>
          <td>
            <div class="vault-action-buttons">
              <button class="btn btn-secondary btn-sm" data-action="view" data-id="${escapeHtml(exp.id)}">View</button>
              <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(exp.id)}">Edit</button>
              <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(exp.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    cards.innerHTML = filteredExpenses.map(exp => {
      const isSelected = selectedExpenseIds.has(String(exp.id));

      return `
        <article class="expense-card vault-card">
          <div style="margin-bottom:10px;">
            <label style="display:flex;align-items:center;gap:8px;">
              <input
                type="checkbox"
                class="expense-selection-checkbox"
                data-selection-id="${escapeHtml(exp.id)}"
                ${isSelected ? "checked" : ""}
                aria-label="Select ${escapeHtml(exp.name)}">
              Select for analysis
            </label>
          </div>

          <div class="expense-card-header">
            <div class="expense-card-name">${escapeHtml(exp.name)}</div>
            <div class="expense-card-amount">${escapeHtml(formatCurrency(exp.amount))}</div>
          </div>

          <div class="expense-card-meta">
            ${escapeHtml(formatDate(exp.expense_date))}
          </div>

          <div class="vault-mobile-description">
            ${escapeHtml(exp.description || "No description")}
          </div>

          <div class="vault-card-actions">
            <button class="btn btn-secondary btn-sm" data-action="view" data-id="${escapeHtml(exp.id)}">View</button>
            <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(exp.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(exp.id)}">Delete</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function updateSummary() {
    const total = filteredExpenses.reduce(
      (sum, exp) => sum + Number(exp.amount || 0), 0
    );

    const count = filteredExpenses.length;
    const average = count ? total / count : 0;

    $("vault-total").textContent = formatCurrency(total);
    $("vault-count").textContent = count;
    $("vault-average").textContent = formatCurrency(average);

    $("popup-total").textContent = formatCurrency(total);
    $("popup-count").textContent = count;
    $("popup-average").textContent = formatCurrency(average);

    const recent = [...filteredExpenses]
      .sort((a, b) => String(b.expense_date).localeCompare(String(a.expense_date)))
      .slice(0, 5);

    const recentList = $("popup-recent-list");

    if (!recent.length) {
      recentList.innerHTML =
        `<li class="vault-recent-empty">No expenses in this filter.</li>`;
      return;
    }

    recentList.innerHTML = recent.map(exp => `
      <li class="recent-item">
        <div class="recent-item-info">
          <div class="recent-item-name">${escapeHtml(exp.name)}</div>
          <div class="recent-item-date">${escapeHtml(formatDate(exp.expense_date))}</div>
        </div>
        <div class="recent-item-amount">
          ${escapeHtml(formatCurrency(exp.amount))}
        </div>
      </li>
    `).join("");
  }

  function openAddModal() {
    $("expense-form").reset();
    $("expense-id").value = "";
    $("expense-date").value = todayString();
    $("modal-title").textContent = "Add Expense";
    $("expense-save-btn").textContent = "Save Expense";
    clearError("expense-form-error");
    showModal("expense-modal");
  }

  function openEditModal(id) {
    const exp = allExpenses.find(item => String(item.id) === String(id));
    if (!exp) return;

    $("expense-id").value = exp.id;
    $("expense-name").value = exp.name || "";
    $("expense-amount").value = exp.amount;
    $("expense-date").value = exp.expense_date || todayString();
    $("expense-description").value = exp.description || "";

    $("modal-title").textContent = "Edit Expense";
    $("expense-save-btn").textContent = "Update Expense";

    clearError("expense-form-error");
    showModal("expense-modal");
  }

  function openViewModal(id) {
    const exp = allExpenses.find(item => String(item.id) === String(id));
    if (!exp) return;

    $("view-name").textContent = exp.name || "-";
    $("view-amount").textContent = formatCurrency(exp.amount);
    $("view-date").textContent = formatDate(exp.expense_date);
    $("view-description").textContent = exp.description || "-";

    $("view-created").textContent = exp.created_at
      ? new Date(exp.created_at).toLocaleString("en-IN")
      : "Not available";

    showModal("view-modal");
  }

  async function saveExpense(event) {
    event.preventDefault();
    clearError("expense-form-error");

    const id = $("expense-id").value;
    const name = $("expense-name").value.trim();
    const amount = Number($("expense-amount").value);
    const date = $("expense-date").value;
    const description = $("expense-description").value.trim();

    if (!name || !date || !Number.isFinite(amount) || amount <= 0) {
      showError("Enter a valid expense name, amount and date.", "expense-form-error");
      return;
    }

    const payload = {
      name,
      amount,
      expense_date: date,
      description,
      vault_id: currentVaultId,
      user_id: currentUser.id
    };

    const saveButton = $("expense-save-btn");
    saveButton.disabled = true;
    saveButton.textContent = id ? "Updating..." : "Saving...";

    try {
      let result;

      if (id) {
        result = await window.supabaseClient
          .from("vault_expenses")
          .update({
            name,
            amount,
            expense_date: date,
            description
          })
          .eq("id", id)
          .eq("vault_id", currentVaultId)
          .eq("user_id", currentUser.id);
      } else {
        result = await window.supabaseClient
          .from("vault_expenses")
          .insert([payload]);
      }

      if (result.error) throw result.error;

      hideModal("expense-modal");
      await fetchExpenses();
    } catch (error) {
      console.error("Save expense error:", error);
      showError(error.message || "Unable to save expense.", "expense-form-error");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = id ? "Update Expense" : "Save Expense";
    }
  }

  function openDeleteModal(id) {
    const exp = allExpenses.find(item => String(item.id) === String(id));
    if (!exp) return;

    pendingDeleteId = exp.id;
    $("delete-expense-name").textContent = exp.name;
    $("delete-confirm").disabled = false;
    $("delete-confirm").textContent = "Delete";
    clearError("delete-error");
    showModal("delete-modal");
  }

  async function confirmDelete() {
    if (!pendingDeleteId) return;

    const button = $("delete-confirm");
    button.disabled = true;
    button.textContent = "Deleting...";
    clearError("delete-error");

    try {
      const { error } = await window.supabaseClient
        .from("vault_expenses")
        .delete()
        .eq("id", pendingDeleteId)
        .eq("vault_id", currentVaultId)
        .eq("user_id", currentUser.id);

      if (error) throw error;

      selectedExpenseIds.delete(String(pendingDeleteId));
      pendingDeleteId = null;
      hideModal("delete-modal");
      await fetchExpenses();
    } catch (error) {
      console.error("Delete expense error:", error);
      showError(error.message || "Unable to delete expense.", "delete-error");
    } finally {
      button.disabled = false;
      button.textContent = "Delete";
    }
  }

  async function downloadPDF() {
    if (!window.jspdf?.jsPDF) {
      alert("PDF library is not available. Please refresh the page.");
      return;
    }

    if (!filteredExpenses.length) {
      alert("There are no expenses to export.");
      return;
    }

    const button = $("download-pdf");
    button.disabled = true;
    button.textContent = "Preparing PDF...";

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF();

      doc.setFontSize(17);
      doc.text(currentVaultName, 14, 16);

      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleDateString("en-IN")}`, 14, 23);
      doc.text(`Transactions: ${filteredExpenses.length}`, 14, 29);

      const rows = filteredExpenses.map(exp => [
        formatDate(exp.expense_date),
        exp.name || "",
        formatCurrency(exp.amount),
        exp.description || "-"
      ]);

      doc.autoTable({
        head: [["Date", "Expense", "Amount", "Description"]],
        body: rows,
        startY: 35,
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fontStyle: "bold" },
        columnStyles: {
          2: { halign: "right" }
        }
      });

      const total = filteredExpenses.reduce(
        (sum, exp) => sum + Number(exp.amount || 0), 0
      );

      const finalY = doc.lastAutoTable?.finalY || 40;

      doc.setFontSize(11);
      doc.text(
        `Filtered Total: ${formatCurrency(total)}`,
        14,
        finalY + 10
      );

      const safeName = currentVaultName
        .replace(/[^\w-]+/g, "_")
        .replace(/^_+|_+$/g, "") || "Vault";

      doc.save(`${safeName}_expenses.pdf`);
    } catch (error) {
      console.error("PDF export error:", error);
      alert("Unable to generate PDF.");
    } finally {
      button.disabled = false;
      button.textContent = "Download PDF";
    }
  }

  function setPreset(preset) {
    selectedPreset = preset;

    document.querySelectorAll(".filter-chip").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.preset === preset
      );
    });

    $("custom-date-filters").classList.toggle(
      "hidden",
      preset !== "custom"
    );

    applyFilters();
  }

  function applyCustomDates() {
    const from = $("date-from").value;
    const to = $("date-to").value;

    if (from && to && from > to) {
      alert("The From date cannot be later than the To date.");
      return;
    }

    applyFilters();
  }

  function handleExpenseAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "view") openViewModal(id);
    if (action === "edit") openEditModal(id);
    if (action === "delete") openDeleteModal(id);
  }

  function handleSelectionChange(event) {
    const checkbox = event.target.closest("[data-selection-id]");
    if (!checkbox) return;

    const id = String(checkbox.dataset.selectionId);

    if (checkbox.checked) {
      selectedExpenseIds.add(id);
    } else {
      selectedExpenseIds.delete(id);
    }

    // Re-render both desktop and mobile lists so checkboxes stay synchronized.
    renderExpenses();
    updateSelectionPanel();
  }

  function handleSelectionPanelClick(event) {
    const removeButton = event.target.closest("[data-selection-remove]");

    if (removeButton) {
      selectedExpenseIds.delete(
        String(removeButton.dataset.selectionRemove)
      );

      renderExpenses();
      updateSelectionPanel();
      return;
    }

    if (event.target.closest("#selection-clear")) {
      selectedExpenseIds.clear();
      renderExpenses();
      updateSelectionPanel();
    }
  }

  function bindEvents() {
    $("add-expense-btn").addEventListener("click", openAddModal);
    $("expense-form").addEventListener("submit", saveExpense);

    $("expenses-tbody").addEventListener("click", handleExpenseAction);
    $("expense-cards").addEventListener("click", handleExpenseAction);

    $("expenses-tbody").addEventListener("change", handleSelectionChange);
    $("expense-cards").addEventListener("change", handleSelectionChange);

    $("vault-selection-panel").addEventListener(
      "click",
      handleSelectionPanelClick
    );

    $("search-input").addEventListener("input", applyFilters);

    document.querySelectorAll(".filter-chip").forEach(button => {
      button.addEventListener("click", () => {
        setPreset(button.dataset.preset);
      });
    });

    $("apply-date-filter").addEventListener("click", applyCustomDates);

    $("clear-date-filter").addEventListener("click", () => {
      $("date-from").value = "";
      $("date-to").value = "";
      applyFilters();
    });

    $("download-pdf").addEventListener("click", downloadPDF);

    $("modal-close").addEventListener("click", () => hideModal("expense-modal"));
    $("modal-cancel").addEventListener("click", () => hideModal("expense-modal"));

    $("view-modal-close").addEventListener("click", () => hideModal("view-modal"));
    $("view-modal-close-btn").addEventListener("click", () => hideModal("view-modal"));

    $("delete-modal-close").addEventListener("click", () => hideModal("delete-modal"));
    $("delete-cancel").addEventListener("click", () => hideModal("delete-modal"));
    $("delete-confirm").addEventListener("click", confirmDelete);

    $("summary-open").addEventListener("click", () => showModal("summary-modal"));
    $("summary-close").addEventListener("click", () => hideModal("summary-modal"));
    $("summary-close-btn").addEventListener("click", () => hideModal("summary-modal"));

    document.querySelectorAll(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", event => {
        if (event.target === overlay) {
          overlay.classList.add("hidden");
        }
      });
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach(modal => {
          modal.classList.add("hidden");
        });
      }
    });
  }

  async function init() {
    try {
      Nav.render("personal-vault");
      await Auth.initAppPage();

      const params = new URLSearchParams(window.location.search);
      currentVaultId = params.get("id");

      if (!currentVaultId) {
        window.location.replace("personal-vault.html");
        return;
      }

      const { data: authData, error: authError } =
        await window.supabaseClient.auth.getUser();

      if (authError || !authData?.user) {
        throw new Error("Please sign in to access your vault.");
      }

      currentUser = authData.user;

      await loadVault();

      createSelectionPanel();
      bindEvents();

      await fetchExpenses();

      $("expense-date").value = todayString();
    } catch (error) {
      console.error("Vault initialization error:", error);
      alert(error.message || "Unable to load this vault.");
      window.location.replace("personal-vault.html");
    }
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
  Vault.init();
});
