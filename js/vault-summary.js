
const GlobalVaultSummary = (() => {
  let userId = null;
  let vaults = [];
  let expenses = [];
  let filteredExpenses = [];
  let selectedPreset = "all";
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
    $("global-summary-error").textContent = message;
  }

  async function fetchData() {
    const client = window.supabaseClient;
    if (!client) throw new Error("Supabase client is not available.");

    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError) throw authError;

    const user = authData?.user;
    if (!user) throw new Error("Please log in to view your vault summary.");

    userId = user.id;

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

    const vaultIds = vaults.map((vault) => vault.id);
    const allRows = [];
    const pageSize = 1000;
    let offset = 0;

    // Fetch every matching row, including records beyond the first 1000.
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

  function applyFilter() {
    const { from, to } = getDateRange();

    filteredExpenses = expenses.filter((expense) => {
      const date = expense.expense_date;

      if (!date) return selectedPreset === "all";
      if (from && date < from) return false;
      if (to && date > to) return false;

      return true;
    });

    render();
  }

  function render() {
    const total = filteredExpenses.reduce(
      (sum, expense) => sum + (Number(expense.amount) || 0),
      0
    );

    $("global-summary-total").textContent = money(total);
    $("global-summary-count").textContent = filteredExpenses.length;
    $("global-summary-vault-count").textContent = vaults.length;

    const periodNames = {
      all: "All Time",
      today: "Today",
      week: "This Week",
      month: "This Month",
      year: "This Year",
      custom: "Custom Range"
    };

    $("global-summary-period").textContent = periodNames[selectedPreset];

    const container = $("global-summary-vaults");

    if (vaults.length === 0) {
      container.innerHTML =
        '<div class="vsummary-empty">No vaults created yet.</div>';
      return;
    }

    container.innerHTML = vaults.map((vault) => {
      const vaultExpenses = filteredExpenses.filter(
        (expense) => expense.vault_id === vault.id
      );

      const vaultTotal = vaultExpenses.reduce(
        (sum, expense) => sum + (Number(expense.amount) || 0),
        0
      );

      const rows = vaultExpenses.length
        ? vaultExpenses.map((expense) => `
            <div class="vsummary-expense-row">
              <div class="vsummary-expense-info">
                <strong>${escapeHtml(expense.name)}</strong>
                <small>
                  ${escapeHtml(expense.expense_date || "No date")}
                  ${expense.description
                    ? " · " + escapeHtml(expense.description)
                    : ""}
                </small>
              </div>
              <span class="vsummary-expense-amount">
                ${money(expense.amount)}
              </span>
            </div>
          `).join("")
        : '<div class="vsummary-empty">No expenses in this date range.</div>';

      return `
        <article class="vsummary-vault-card">
          <div class="vsummary-vault-top">
            <div>
              <h4>${escapeHtml(vault.vault_name)}</h4>
              <small>${vaultExpenses.length} transaction(s)</small>
            </div>
            <div class="vsummary-vault-total">${money(vaultTotal)}</div>
          </div>
          <div class="vsummary-expenses">${rows}</div>
        </article>
      `;
    }).join("");
  }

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

  async function load() {
    $("global-summary-vaults").innerHTML =
      '<div class="vsummary-empty">Loading your vault summary...</div>';

    try {
      await fetchData();
      applyFilter();
    } catch (error) {
      console.error("Global vault summary error:", error);
      $("global-summary-vaults").innerHTML =
        '<div class="vsummary-empty">Unable to load summary.</div>';
      showError(error.message || "Unable to load summary.");
    }
  }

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

    doc.setFontSize(18);
    doc.text("Personal Vault - Quick Summary", 14, 18);

    doc.setFontSize(10);
    doc.text(`Period: ${$("global-summary-period").textContent}`, 14, 26);
    doc.text(`Overall Total: ${money(total)}`, 14, 33);
    doc.text(`Transactions: ${filteredExpenses.length}`, 14, 40);

    const rows = [];

    vaults.forEach((vault) => {
      const items = filteredExpenses.filter(
        (expense) => expense.vault_id === vault.id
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

      items.forEach((expense) => {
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
      startY: 48,
      head: [["Vault / Expense", "Date / Transactions", "Amount"]],
      body: rows,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [45, 90, 150] }
    });

    doc.save("personal-vault-summary.pdf");
  }

  function bindEvents() {
    $("global-summary-btn")?.addEventListener("click", openModal);
    $("global-summary-close")?.addEventListener("click", closeModal);
    $("global-summary-close-bottom")?.addEventListener("click", closeModal);
    $("global-summary-download")?.addEventListener("click", downloadPDF);

    $("global-summary-modal")?.addEventListener("click", (event) => {
      if (event.target.id === "global-summary-modal") closeModal();
    });

    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        !$("global-summary-modal").classList.contains("hidden")
      ) {
        closeModal();
      }
    });

    $("global-summary-preset")?.addEventListener("change", (event) => {
      selectedPreset = event.target.value;

      $("global-summary-custom").classList.toggle(
        "hidden",
        selectedPreset !== "custom"
      );

      showError("");

      if (selectedPreset !== "custom") {
        applyFilter();
      }
    });

    $("global-summary-apply")?.addEventListener("click", applyCustomFilter);
  }

  function init() {
    if (!$("global-summary-btn") || !$("global-summary-modal")) return;
    bindEvents();
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", GlobalVaultSummary.init);
