const Vault = (() => {

  async function loadVault() {

    const params = new URLSearchParams(window.location.search);
    const vaultId = params.get("id");

    if (!vaultId) {
      alert("Vault not found");
      window.location.href = "personal-vault.html";
      return;
    }

    const { data, error } = await window.supabaseClient
      .from("expense_vaults")
      .select("*")
      .eq("id", vaultId)
      .single();

    if (error) {
      console.error(error);
      alert("Vault not found");
      window.location.href = "personal-vault.html";
      return;
    }

    document.getElementById("vault-title").textContent =
      data.vault_name;
  }

  async function addExpense(e) {

  e.preventDefault();

  const params = new URLSearchParams(window.location.search);
  const vaultId = params.get("id");

  const {
    data: { user }
  } = await window.supabaseClient.auth.getUser();

  const name = document
    .getElementById("expense-name")
    .value
    .trim();

  const amount = Number(
    document.getElementById("expense-amount").value
  );

  const expenseDate =
    document.getElementById("expense-date").value;

  const description = document
    .getElementById("expense-description")
    .value
    .trim();

  const { error } = await window.supabaseClient
    .from("vault_expenses")
    .insert([
      {
        vault_id: vaultId,
        user_id: user.id,
        name,
        amount,
        expense_date: expenseDate,
        description
      }
    ]);

  if (error) {
    console.error(error);
    alert(error.message);
    return;
  }

  alert("Expense Added Successfully");

  document.getElementById("expense-form").reset();

  document.getElementById("expense-date").value =
    new Date().toISOString().split("T")[0];

  await loadExpenses();

}
  async function loadExpenses() {

  const params = new URLSearchParams(window.location.search);
  const vaultId = params.get("id");

  const { data, error } = await window.supabaseClient
    .from("vault_expenses")
    .select("*")
    .eq("vault_id", vaultId)
    .order("expense_date", { ascending: false });

  if (error) {
    console.error(error);
    alert("Failed to load expenses.");
    return;
  }

  const tbody = document.getElementById("expense-list");
  const totalEl = document.getElementById("vault-total");

  if (!data || data.length === 0) {

    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center;">
          No Expenses Found
        </td>
      </tr>
    `;

    totalEl.textContent = "₹0.00";

    return;
  }

  let total = 0;

  tbody.innerHTML = data.map(exp => {

    total += Number(exp.amount);

    return `
      <tr>

        <td>
          ${new Date(exp.expense_date).toLocaleDateString("en-IN")}
        </td>

        <td>
          ${exp.name}
        </td>

        <td>
          ₹${Number(exp.amount).toFixed(2)}
        </td>

        <td>
          ${exp.description || "-"}
        </td>

        <td>

          <button
            class="btn btn-danger delete-btn"
            data-id="${exp.id}">

            Delete

          </button>

        </td>

      </tr>
    `;

  }).join("");

  totalEl.textContent = `₹${total.toFixed(2)}`;

  document.querySelectorAll(".delete-btn").forEach(button => {

    button.addEventListener("click", () => {

      deleteExpense(button.dataset.id);

    });

  });

}
async function deleteExpense(id) {

  if (!confirm("Delete this expense?")) {
    return;
  }

  const { error } = await window.supabaseClient
    .from("vault_expenses")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(error);
    alert(error.message);
    return;
  }

  await loadExpenses();

}
async function downloadPDF() {

  const params = new URLSearchParams(window.location.search);
  const vaultId = params.get("id");

  const { data, error } = await window.supabaseClient
    .from("vault_expenses")
    .select("*")
    .eq("vault_id", vaultId)
    .order("expense_date", { ascending: true });

  if (error) {
    alert("Failed to load expenses.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const title = document.getElementById("vault-title").textContent;

  doc.setFontSize(18);
  doc.text(title, 14, 15);

  const rows = data.map(exp => [
    new Date(exp.expense_date).toLocaleDateString("en-IN"),
    exp.name,
    `₹${Number(exp.amount).toFixed(2)}`,
    exp.description || "-"
  ]);

  doc.autoTable({
    head: [["Date", "Expense", "Amount", "Description"]],
    body: rows,
    startY: 25
  });

  const total = data.reduce((sum, exp) => sum + Number(exp.amount), 0);

  doc.text(
    `Grand Total: ₹${total.toFixed(2)}`,
    14,
    doc.lastAutoTable.finalY + 10
  );

  doc.save(`${title}.pdf`);

}
async function init() {

  Nav.render("personal-vault");

  await Auth.initAppPage();

  await loadVault();

  document.getElementById("expense-date").value =
    new Date().toISOString().split("T")[0];

  await loadExpenses();

  document
    .getElementById("expense-form")
    ?.addEventListener("submit", addExpense);

  document
    .getElementById("download-pdf")
    ?.addEventListener("click", downloadPDF);

}

  return {
    init
  };

})();

document.addEventListener("DOMContentLoaded", () => {
  Vault.init();
});