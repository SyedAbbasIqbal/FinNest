
const GlobalVaultSummary = (() => {
  let userId = null;
  let vaults = [];
  let expenses = [];
  let filteredExpenses = [];
  let excludedFilteredExpenses = [];

  let excludedExpenseIds = new Set();

  let selectedPreset = "all";
  let selectedVaultId = "all";
  let customFrom = "";
  let customTo = "";

  const $ = (id) => document.getElementById(id);

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(value) || 0);

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  // ==========================================
  // SAVE AND LOAD EXCLUDED TRANSACTIONS
  // ==========================================

  function getStorageKey() {
    return `finnest_vault_summary_excluded_${userId}`;
  }

  function loadExcludedIds() {
    excludedExpenseIds = new Set();

    try {
      const saved = localStorage.getItem(getStorageKey());

      if (saved) {
        const ids = JSON.parse(saved);

        if (Array.isArray(ids)) {
          excludedExpenseIds = new Set(ids.map(String));
        }
      }
    } catch (error) {
      console.warn("Unable to load excluded transactions:", error);
    }
  }

  function saveExcludedIds() {
    try {
      localStorage.setItem(
        getStorageKey(),
        JSON.stringify([...excludedExpenseIds])
      );

      return true;
    } catch (error) {
      console.error("Unable to save excluded transactions:", error);
      showError("Unable to save this change in browser storage.");
      return false;
    }
  }

  // ==========================================
  // DATE FUNCTIONS
  // ==========================================

  function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function getDateRange() {
    const now = new Date();
    const today = localDate(now);

    let from = "";
    let to = today;

    if (selectedPreset === "today") {
      from = today;

    } else if (selectedPreset === "week") {
      const start = new Date(now);
      const day = (start.getDay() + 6) % 7;

      start.setDate(start.getDate() - day);
      from = localDate(start);

    } else if (selectedPreset === "month") {
      from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

    } else if (selectedPreset === "year") {
      from = `${now.getFullYear()}-01-01`;

    } else if (selectedPreset === "custom") {
      from = customFrom;
      to = customTo;
    }

    return { from, to };
  }

  function showError(message = "") {
    const errorElement = $("global-summary-error");

    if (errorElement) {
      errorElement.textContent = message;
    }
  }

  // ==========================================
  // VAULT DROPDOWN
  // ==========================================

  function createVaultDropdown() {
    const filters = document.querySelector(".vsummary-filters");

    if (!filters || $("global-summary-vault-select")) return;

    const wrapper = document.createElement("div");

    wrapper.className = "vsummary-vault-filter";

    wrapper.innerHTML = `
      <label for="global-summary-vault-select">
        Select Vault
      </label>

      <select id="global-summary-vault-select">
        <option value="all">All Vaults</option>
      </select>
    `;

    filters.prepend(wrapper);

    const select = $("global-summary-vault-select");

    select.style.width = "100%";
    select.style.padding = "10px";
    select.style.borderRadius = "8px";
    select.style.border = "1px solid var(--border-color, #ccc)";
    select.style.background = "var(--card-bg, #fff)";
    select.style.color = "var(--text-color, #222)";
  }

  function populateVaultDropdown() {
    const select = $("global-summary-vault-select");

    if (!select) return;

    select.innerHTML = `
      <option value="all">All Vaults</option>

      ${vaults.map(vault => `
        <option value="${escapeHtml(vault.id)}">
          ${escapeHtml(vault.vault_name)}
        </option>
      `).join("")}
    `;

    const exists =
      selectedVaultId === "all" ||
      vaults.some(
        vault => String(vault.id) === String(selectedVaultId)
      );

    if (!exists) {
      selectedVaultId = "all";
    }

    select.value = selectedVaultId;
  }

  // ==========================================
  // SUMMARY ACTION BUTTONS
  // ==========================================

  function createSummaryActionButtons() {
    const filters = document.querySelector(".vsummary-filters");

    if (!filters || $("global-summary-actions")) return;

    const wrapper = document.createElement("div");

    wrapper.id = "global-summary-actions";

    wrapper.style.cssText = `
      display:flex;
      flex-wrap:wrap;
      gap:10px;
      margin:12px 0;
    `;

    wrapper.innerHTML = `
      <button
        type="button"
        id="global-summary-refresh"
        style="
          padding:9px 14px;
          border:1px solid #2563eb;
          border-radius:8px;
          background:#2563eb;
          color:white;
          cursor:pointer;
        "
      >
        ↻ Refresh Summary
      </button>

      <button
        type="button"
        id="global-summary-clear-exclusions"
        style="
          padding:9px 14px;
          border:1px solid #16a34a;
          border-radius:8px;
          background:transparent;
          color:#16a34a;
          cursor:pointer;
        "
      >
        Clear Exclusions
      </button>
    `;

    filters.appendChild(wrapper);
  }

  // ==========================================
  // FETCH DATA FROM SUPABASE
  // ==========================================

  async function fetchData() {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client is not available.");
    }

    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError) throw authError;

    const user = authData?.user;

    if (!user) {
      throw new Error("Please log in to view your vault summary.");
    }

    userId = user.id;

    // Load this user's saved exclusions.
    loadExcludedIds();

    const { data: vaultData, error: vaultError } = await client
      .from("expense_vaults")
      .select("id, vault_name")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (vaultError) throw vaultError;

    vaults = vaultData || [];

    if (vaults.length === 0) {
      expenses = [];
      return;
    }

    const vaultIds = vaults.map(vault => vault.id);

    const allRows = [];

    const pageSize = 1000;
    let offset = 0;

    while (true) {
      const { data, error } = await client
        .from("vault_expenses")
        .select("id, vault_id, user_id, name, amount, expense_date, description")
        .eq("user_id", userId)
        .in("vault_id", vaultIds)
        .order("expense_date", { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      const page = data || [];

      allRows.push(...page);

      if (page.length < pageSize) break;

      offset += pageSize;
    }

    expenses = allRows;
  }

  // ==========================================
  // APPLY FILTERS
  // ==========================================

  function applyFilter() {
    const { from, to } = getDateRange();

    const baseExpenses = expenses.filter(expense => {

      if (
        selectedVaultId !== "all" &&
        String(expense.vault_id) !== String(selectedVaultId)
      ) {
        return false;
      }

      const date = expense.expense_date;

      if (!date) {
        return selectedPreset === "all";
      }

      if (from && date < from) return false;
      if (to && date > to) return false;

      return true;
    });

    filteredExpenses = baseExpenses.filter(
      expense => !excludedExpenseIds.has(String(expense.id))
    );

    excludedFilteredExpenses = baseExpenses.filter(
      expense => excludedExpenseIds.has(String(expense.id))
    );

    render();
  }

  // ==========================================
  // RENDER TRANSACTION ROW
  // ==========================================

  function renderExpenseRow(expense, excluded = false) {
    const id = escapeHtml(expense.id);

    return `
      <div class="vsummary-expense-row">

        <div class="vsummary-expense-info">

          <strong>
            ${escapeHtml(expense.name)}
          </strong>

          <small>
            ${escapeHtml(expense.expense_date || "No date")}

            ${expense.description
              ? " · " + escapeHtml(expense.description)
              : ""}
          </small>

        </div>

        <div style="
          display:flex;
          align-items:center;
          gap:10px;
          flex-shrink:0;
        ">

          <span class="vsummary-expense-amount">
            ${money(expense.amount)}
          </span>

          ${
            excluded
              ? `
                <button
                  type="button"
                  class="vsummary-restore-btn"
                  data-restore-expense="${id}"
                  style="
                    padding:6px 10px;
                    border:1px solid #16a34a;
                    border-radius:6px;
                    background:transparent;
                    color:#16a34a;
                    cursor:pointer;
                    font-size:12px;
                  "
                >
                  Restore
                </button>
              `
              : `
                <button
                  type="button"
                  class="vsummary-remove-btn"
                  data-exclude-expense="${id}"
                  style="
                    padding:6px 10px;
                    border:1px solid #dc2626;
                    border-radius:6px;
                    background:transparent;
                    color:#dc2626;
                    cursor:pointer;
                    font-size:12px;
                  "
                >
                  Remove
                </button>
              `
          }

        </div>
      </div>
    `;
  }

  // ==========================================
  // RENDER SUMMARY
  // ==========================================

  function render() {
    const total = filteredExpenses.reduce(
      (sum, expense) => sum + (Number(expense.amount) || 0),
      0
    );

    const totalElement = $("global-summary-total");
    const countElement = $("global-summary-count");
    const vaultCountElement = $("global-summary-vault-count");

    if (totalElement) {
      totalElement.textContent = money(total);
    }

    if (countElement) {
      countElement.textContent = filteredExpenses.length;
    }

    const visibleVaults = selectedVaultId === "all"
      ? vaults
      : vaults.filter(
          vault => String(vault.id) === String(selectedVaultId)
        );

    if (vaultCountElement) {
      vaultCountElement.textContent = visibleVaults.length;
    }

    const periodNames = {
      all: "All Time",
      today: "Today",
      week: "This Week",
      month: "This Month",
      year: "This Year",
      custom: "Custom Range"
    };

    const periodElement = $("global-summary-period");

    if (periodElement) {
      periodElement.textContent = periodNames[selectedPreset];
    }

    const container = $("global-summary-vaults");

    if (!container) return;

    if (visibleVaults.length === 0) {
      container.innerHTML =
        '<div class="vsummary-empty">No vaults created yet.</div>';

      return;
    }

    const excludedNotice = excludedFilteredExpenses.length
      ? `
        <div style="
          margin-bottom:15px;
          padding:12px;
          border:1px solid #d97706;
          border-radius:8px;
          background:rgba(217,119,6,0.07);
        ">

          <strong>
            ${excludedFilteredExpenses.length}
            transaction(s) excluded from this summary
          </strong>

          <small style="display:block;margin-top:4px;">
            These transactions are still saved in your original vaults.
            You can restore them below.
          </small>

        </div>
      `
      : "";

    const vaultCards = visibleVaults.map(vault => {

      const vaultExpenses = filteredExpenses.filter(
        expense => String(expense.vault_id) === String(vault.id)
      );

      const excludedVaultExpenses = excludedFilteredExpenses.filter(
        expense => String(expense.vault_id) === String(vault.id)
      );

      const vaultTotal = vaultExpenses.reduce(
        (sum, expense) => sum + (Number(expense.amount) || 0),
        0
      );

      const rows = vaultExpenses.length
        ? vaultExpenses.map(expense =>
            renderExpenseRow(expense, false)
          ).join("")
        : `
          <div class="vsummary-empty">
            No included expenses in this date range.
          </div>
        `;

      const excludedRows = excludedVaultExpenses.length
        ? `
          <div style="
            margin:12px 0;
            padding:12px;
            border:1px dashed #d97706;
            border-radius:8px;
          ">

            <strong style="color:#d97706;">
              Excluded Transactions (${excludedVaultExpenses.length})
            </strong>

            <div class="vsummary-expenses">

              ${excludedVaultExpenses.map(expense =>
                renderExpenseRow(expense, true)
              ).join("")}

            </div>

          </div>
        `
        : "";

      return `
        <article class="vsummary-vault-card">

          <div class="vsummary-vault-top">

            <div>
              <h4>${escapeHtml(vault.vault_name)}</h4>
              <small>${vaultExpenses.length} transaction(s)</small>
            </div>

            <div class="vsummary-vault-total">
              ${money(vaultTotal)}
            </div>

          </div>

          <div class="vsummary-expenses">
            ${rows}
          </div>

          ${excludedRows}

        </article>
      `;
    }).join("");

    container.innerHTML = excludedNotice + vaultCards;
  }

  // ==========================================
  // EXCLUDE TRANSACTION
  // ==========================================

  function excludeExpense(expenseId) {
    const expense = expenses.find(
      item => String(item.id) === String(expenseId)
    );

    if (!expense) {
      showError("Transaction could not be found.");
      return;
    }

    if (excludedExpenseIds.has(String(expenseId))) return;

    const confirmed = window.confirm(
      `Remove "${expense.name}" (${money(expense.amount)}) from Quick Summary?\n\n` +
      "This will NOT delete the original transaction from your vault."
    );

    if (!confirmed) return;

    excludedExpenseIds.add(String(expenseId));

    if (!saveExcludedIds()) {
      excludedExpenseIds.delete(String(expenseId));
      return;
    }

    showError("");
    applyFilter();
  }

  // ==========================================
  // RESTORE ONE TRANSACTION
  // ==========================================

  function restoreExpense(expenseId) {
    if (!excludedExpenseIds.has(String(expenseId))) return;

    excludedExpenseIds.delete(String(expenseId));

    if (!saveExcludedIds()) {
      excludedExpenseIds.add(String(expenseId));
      return;
    }

    showError("");
    applyFilter();
  }

  // ==========================================
  // CLEAR ALL EXCLUSIONS
  // ==========================================

  function clearAllExclusions() {
    if (excludedExpenseIds.size === 0) {
      showError("There are no excluded transactions to restore.");
      return;
    }

    const confirmed = window.confirm(
      "Restore all previously excluded transactions?\n\n" +
      "All transactions will appear again in Quick Summary."
    );

    if (!confirmed) return;

    const previousIds = new Set(excludedExpenseIds);

    excludedExpenseIds.clear();

    if (!saveExcludedIds()) {
      excludedExpenseIds = previousIds;
      return;
    }

    showError("");
    applyFilter();
  }

  // ==========================================
  // OPEN AND CLOSE MODAL
  // ==========================================

  function openModal() {
    $("global-summary-modal").classList.remove("hidden");

    document.body.style.overflow = "hidden";

    showError("");

    load();
  }

  function closeModal() {
    $("global-summary-modal").classList.add("hidden");

    document.body.style.overflow = "";
  }

  // ==========================================
  // LOAD SUMMARY
  // ==========================================

  async function load() {
    const container = $("global-summary-vaults");

    if (container) {
      container.innerHTML =
        '<div class="vsummary-empty">Loading your vault summary...</div>';
    }

    try {
      await fetchData();

      populateVaultDropdown();

      applyFilter();

    } catch (error) {
      console.error("Global vault summary error:", error);

      if (container) {
        container.innerHTML =
          '<div class="vsummary-empty">Unable to load summary.</div>';
      }

      showError(error.message || "Unable to load summary.");
    }
  }

  // ==========================================
  // CUSTOM DATE FILTER
  // ==========================================

  function applyCustomFilter() {
    customFrom = $("global-summary-from").value;
    customTo = $("global-summary-to").value;

    if (!customFrom || !customTo) {
      showError("Please select both From and To dates.");
      return;
    }

    if (customFrom > customTo) {
      showError("From date cannot be after To date.");
      return;
    }

    selectedPreset = "custom";

    showError("");

    applyFilter();
  }

  // ==========================================
  // PDF EXPORT
  // ==========================================

  function downloadPDF() {
    const JsPDF = window.jspdf?.jsPDF;

    if (!JsPDF) {
      showError("PDF library is not loaded. Refresh the page and try again.");
      return;
    }

    const doc = new JsPDF();

    const total = filteredExpenses.reduce(
      (sum, expense) => sum + (Number(expense.amount) || 0),
      0
    );

    const visibleVaults = selectedVaultId === "all"
      ? vaults
      : vaults.filter(
          vault => String(vault.id) === String(selectedVaultId)
        );

    const selectedVault = visibleVaults.length === 1
      ? visibleVaults[0].vault_name
      : "All Vaults";

    doc.setFontSize(18);

    doc.text("Personal Vault - Quick Summary", 14, 18);

    doc.setFontSize(10);

    doc.text(`Vault: ${selectedVault}`, 14, 26);

    doc.text(
      `Period: ${$("global-summary-period").textContent}`,
      14,
      33
    );

    doc.text(`Overall Total: ${money(total)}`, 14, 40);

    doc.text(
      `Transactions: ${filteredExpenses.length}`,
      14,
      47
    );

    doc.text(
      `Excluded Transactions: ${excludedFilteredExpenses.length}`,
      14,
      54
    );

    const rows = [];

    visibleVaults.forEach(vault => {

      const items = filteredExpenses.filter(
        expense => String(expense.vault_id) === String(vault.id)
      );

      const vaultTotal = items.reduce(
        (sum, expense) => sum + (Number(expense.amount) || 0),
        0
      );

      rows.push([
        vault.vault_name,
        `${items.length} transactions`,
        money(vaultTotal)
      ]);

      items.forEach(expense => {
        rows.push([
          `  ${expense.name || ""}`,
          expense.expense_date || "",
          money(expense.amount)
        ]);
      });
    });

    if (typeof doc.autoTable !== "function") {
      showError("PDF table extension is not loaded. Refresh the page.");
      return;
    }

    doc.autoTable({
      startY: 62,
      head: [["Vault / Expense", "Date / Transactions", "Amount"]],
      body: rows,
      styles: {
        fontSize: 9,
        cellPadding: 3
      },
      headStyles: {
        fillColor: [45, 90, 150]
      }
    });

    const filename = selectedVaultId === "all"
      ? "personal-vault-summary.pdf"
      : `vault-summary-${selectedVaultId}.pdf`;

    doc.save(filename);
  }

  // ==========================================
  // EVENT LISTENERS
  // ==========================================

  function bindEvents() {

    $("global-summary-btn")?.addEventListener(
      "click",
      openModal
    );

    $("global-summary-close")?.addEventListener(
      "click",
      closeModal
    );

    $("global-summary-close-bottom")?.addEventListener(
      "click",
      closeModal
    );

    $("global-summary-download")?.addEventListener(
      "click",
      downloadPDF
    );

    $("global-summary-modal")?.addEventListener(
      "click",
      event => {
        if (event.target.id === "global-summary-modal") {
          closeModal();
        }
      }
    );

    document.addEventListener("keydown", event => {
      if (
        event.key === "Escape" &&
        !$("global-summary-modal").classList.contains("hidden")
      ) {
        closeModal();
      }
    });

    // Date preset
    $("global-summary-preset")?.addEventListener(
      "change",
      event => {
        selectedPreset = event.target.value;

        $("global-summary-custom").classList.toggle(
          "hidden",
          selectedPreset !== "custom"
        );

        showError("");

        if (selectedPreset !== "custom") {
          applyFilter();
        }
      }
    );

    // Custom date apply
    $("global-summary-apply")?.addEventListener(
      "click",
      applyCustomFilter
    );

    // Vault selector
    $("global-summary-vault-select")?.addEventListener(
      "change",
      event => {
        selectedVaultId = event.target.value;

        showError("");

        applyFilter();
      }
    );

    // Refresh summary
    $("global-summary-refresh")?.addEventListener(
      "click",
      async event => {
        const button = event.currentTarget;

        if (button.disabled) return;

        button.disabled = true;
        button.textContent = "Refreshing...";

        try {
          await load();
        } finally {
          button.disabled = false;
          button.textContent = "↻ Refresh Summary";
        }
      }
    );

    // Clear all exclusions
    $("global-summary-clear-exclusions")?.addEventListener(
      "click",
      clearAllExclusions
    );

    // Event delegation for Remove and Restore buttons
    $("global-summary-vaults")?.addEventListener(
      "click",
      event => {

        const removeButton = event.target.closest(
          "[data-exclude-expense]"
        );

        if (removeButton) {
          excludeExpense(
            removeButton.dataset.excludeExpense
          );

          return;
        }

        const restoreButton = event.target.closest(
          "[data-restore-expense]"
        );

        if (restoreButton) {
          restoreExpense(
            restoreButton.dataset.restoreExpense
          );
        }
      }
    );
  }

  // ==========================================
  // INITIALIZE
  // ==========================================

  function init() {
    if (
      !$("global-summary-btn") ||
      !$("global-summary-modal")
    ) {
      return;
    }

    createVaultDropdown();

    createSummaryActionButtons();

    bindEvents();
  }

  return { init };

})();

document.addEventListener(
  "DOMContentLoaded",
  GlobalVaultSummary.init
);
