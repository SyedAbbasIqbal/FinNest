const Expenses = (() => {
  let allExpenses = [];
  let filteredExpenses = [];
  let deleteTargetId = null;
  let currentPreset = 'all';
  let dateFrom = '';
  let dateTo = '';

  function getDateRangeForPreset(preset) {
    switch (preset) {
      case 'today': return Utils.getTodayRange();
      case 'week': return Utils.getWeekRange();
      case 'month': return Utils.getMonthRange();
      case 'year': return Utils.getYearRange();
      default: return { start: '', end: '' };
    }
  }

  function updateFilterUI() {
    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.preset === currentPreset);
    });

    const customDates = document.getElementById('custom-dates');
    if (customDates) {
      customDates.classList.toggle('hidden', currentPreset !== 'custom');
    }
  }

  function applySearchFilter() {
    const query = document.getElementById('search-input')?.value.trim().toLowerCase() || '';
    filteredExpenses = allExpenses.filter((e) => {
      if (!query) return true;
      const name = (e.name || '').toLowerCase();
      const desc = (e.description || '').toLowerCase();
      return name.includes(query) || desc.includes(query);
    });
    renderExpenses();
  }

  async function fetchExpenses() {
    if (currentPreset === 'custom') {
      dateFrom = document.getElementById('date-from')?.value || '';
      dateTo = document.getElementById('date-to')?.value || '';
    } else if (currentPreset !== 'all') {
      const range = getDateRangeForPreset(currentPreset);
      dateFrom = range.start;
      dateTo = range.end;
    } else {
      dateFrom = '';
      dateTo = '';
    }

    allExpenses = await Utils.fetchUserExpenses({ from: dateFrom || undefined, to: dateTo || undefined });
    applySearchFilter();
  }

  function renderExpenses() {
    const tbody = document.getElementById('expenses-tbody');
    const cards = document.getElementById('expense-cards');
    const emptyState = document.getElementById('empty-state');
    const countEl = document.getElementById('expense-count');

    if (!tbody || !cards) return;

    tbody.innerHTML = '';
    cards.innerHTML = '';

    if (countEl) {
      countEl.textContent = `${filteredExpenses.length} expense${filteredExpenses.length !== 1 ? 's' : ''}`;
    }

    if (filteredExpenses.length === 0) {
      emptyState?.classList.remove('hidden');
      return;
    }

    emptyState?.classList.add('hidden');

    filteredExpenses.forEach((expense) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${Utils.escapeHtml(expense.name)}</td>
        <td class="amount">${Utils.formatCurrency(expense.amount)}</td>
        <td class="description-cell" title="${Utils.escapeHtml(expense.description || '')}">${Utils.escapeHtml(expense.description || '—')}</td>
        <td>${Utils.formatDate(expense.expense_date)}</td>
        <td class="actions">
          <button class="btn btn-secondary btn-sm view-btn" data-id="${expense.id}">View</button>
          <button class="btn btn-secondary btn-sm edit-btn" data-id="${expense.id}">Edit</button>
          <button class="btn btn-danger btn-sm delete-btn" data-id="${expense.id}" data-name="${Utils.escapeHtml(expense.name)}">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);

      const card = document.createElement('div');
      card.className = 'expense-card';
      card.innerHTML = `
        <div class="expense-card-header">
          <span class="expense-card-name">${Utils.escapeHtml(expense.name)}</span>
          <span class="expense-card-amount">${Utils.formatCurrency(expense.amount)}</span>
        </div>
        <div class="expense-card-meta">${Utils.formatDate(expense.expense_date)}</div>
        ${expense.description ? `<div class="expense-card-desc">${Utils.escapeHtml(expense.description)}</div>` : ''}
        <div class="expense-card-actions">
          <button class="btn btn-secondary btn-sm view-btn" data-id="${expense.id}">View</button>
          <button class="btn btn-secondary btn-sm edit-btn" data-id="${expense.id}">Edit</button>
          <button class="btn btn-danger btn-sm delete-btn" data-id="${expense.id}" data-name="${Utils.escapeHtml(expense.name)}">Delete</button>
        </div>
      `;
      cards.appendChild(card);
    });

    bindActionButtons();
  }

  function bindActionButtons() {
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => openViewModal(btn.dataset.id));
    });
    document.querySelectorAll('.edit-btn').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });
    document.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => openDeleteModal(btn.dataset.id, btn.dataset.name));
    });
  }

  function openAddModal() {
    document.getElementById('modal-title').textContent = 'Add Expense';
    document.getElementById('expense-id').value = '';
    document.getElementById('expense-name').value = '';
    document.getElementById('expense-amount').value = '';
    document.getElementById('expense-description').value = '';
    document.getElementById('expense-date').value = Utils.todayStr();
    document.getElementById('expense-form-error').classList.add('hidden');
    document.getElementById('expense-modal').classList.remove('hidden');
    document.getElementById('expense-name').focus();
  }

  function openEditModal(id) {
    const expense = allExpenses.find((e) => e.id === id);
    if (!expense) return;

    document.getElementById('modal-title').textContent = 'Edit Expense';
    document.getElementById('expense-id').value = expense.id;
    document.getElementById('expense-name').value = expense.name;
    document.getElementById('expense-amount').value = expense.amount;
    document.getElementById('expense-description').value = expense.description || '';
    document.getElementById('expense-date').value = expense.expense_date;
    document.getElementById('expense-form-error').classList.add('hidden');
    document.getElementById('expense-modal').classList.remove('hidden');
    document.getElementById('expense-name').focus();
  }

  function openViewModal(id) {
    const expense = allExpenses.find((e) => e.id === id);
    if (!expense) return;

    document.getElementById('view-name').textContent = expense.name;
    document.getElementById('view-amount').textContent = Utils.formatCurrency(expense.amount);
    document.getElementById('view-description').textContent = expense.description || '—';
    document.getElementById('view-date').textContent = Utils.formatDate(expense.expense_date);
    document.getElementById('view-created').textContent = Utils.formatDateTime(expense.created_at);
    document.getElementById('view-updated').textContent = Utils.formatDateTime(expense.updated_at);
    document.getElementById('view-modal').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('expense-modal').classList.add('hidden');
  }

  function closeViewModal() {
    document.getElementById('view-modal').classList.add('hidden');
  }

  function openDeleteModal(id, name) {
    deleteTargetId = id;
    document.getElementById('delete-expense-name').textContent = name;
    document.getElementById('delete-modal').classList.remove('hidden');
  }

  function closeDeleteModal() {
    deleteTargetId = null;
    document.getElementById('delete-modal').classList.add('hidden');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errorEl = document.getElementById('expense-form-error');
    errorEl.classList.add('hidden');

    const id = document.getElementById('expense-id').value;
    const name = document.getElementById('expense-name').value.trim();
    const amount = parseFloat(document.getElementById('expense-amount').value);
    const description = document.getElementById('expense-description').value.trim();
    const expense_date = document.getElementById('expense-date').value;

    if (!name) {
      errorEl.textContent = 'Expense name is required.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!amount || amount <= 0) {
      errorEl.textContent = 'Amount must be greater than zero.';
      errorEl.classList.remove('hidden');
      return;
    }
    if (!expense_date) {
      errorEl.textContent = 'Date is required.';
      errorEl.classList.remove('hidden');
      return;
    }

    const user = Auth.getUser();
    if (!user) return;

    App.showLoading(true);

    if (id) {
      const { error } = await window.supabaseClient
        .from('expenses')
        .update({ name, amount, description, expense_date })
        .eq('id', id);
      App.showLoading(false);
      if (error) {
        errorEl.textContent = error.message;
        errorEl.classList.remove('hidden');
        return;
      }
    } else {
      const { error } = await window.supabaseClient
        .from('expenses')
        .insert({ user_id: user.id, name, amount, description, expense_date });
      App.showLoading(false);
      if (error) {
        errorEl.textContent = error.message;
        errorEl.classList.remove('hidden');
        return;
      }
    }

    closeModal();
    await fetchExpenses();
  }

  async function confirmDelete() {
  if (!deleteTargetId) return;

  const password =
    document.getElementById('delete-password').value;

  const errorEl =
    document.getElementById('delete-error');

  errorEl.classList.add('hidden');

  const {
    data: { user }
  } = await window.supabaseClient.auth.getUser();

  const { error: authError } =
    await window.supabaseClient.auth.signInWithPassword({
      email: user.email,
      password
    });

  if (authError) {
    errorEl.textContent = 'Incorrect password';
    errorEl.classList.remove('hidden');
    return;
  }

  App.showLoading(true);

  const { error } = await window.supabaseClient
    .from('expenses')
    .delete()
    .eq('id', deleteTargetId);

  App.showLoading(false);

  if (error) {
    errorEl.textContent = error.message;
    errorEl.classList.remove('hidden');
    return;
  }

  closeDeleteModal();
  await fetchExpenses();
}

  function setPreset(preset) {
    currentPreset = preset;
    updateFilterUI();
    if (preset !== 'custom') {
      fetchExpenses();
    }
  }

  function clearFilters() {
    currentPreset = 'all';
    document.getElementById('search-input').value = '';
    document.getElementById('date-from').value = '';
    document.getElementById('date-to').value = '';
    updateFilterUI();
    fetchExpenses();
  }

  async function init() {
    Nav.render('expenses');
    await Auth.initAppPage();

    document.getElementById('add-expense-btn')?.addEventListener('click', openAddModal);
    document.getElementById('modal-close')?.addEventListener('click', closeModal);
    document.getElementById('modal-cancel')?.addEventListener('click', closeModal);
    document.getElementById('expense-form')?.addEventListener('submit', handleSubmit);
    document.getElementById('view-modal-close')?.addEventListener('click', closeViewModal);
    document.getElementById('view-modal-close-btn')?.addEventListener('click', closeViewModal);
    document.getElementById('delete-modal-close')?.addEventListener('click', closeDeleteModal);
    document.getElementById('delete-cancel')?.addEventListener('click', closeDeleteModal);
    document.getElementById('delete-confirm')?.addEventListener('click', confirmDelete);

    document.getElementById('search-input')?.addEventListener('input', applySearchFilter);

    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => setPreset(chip.dataset.preset));
    });

    document.getElementById('apply-filter-btn')?.addEventListener('click', () => {
      currentPreset = 'custom';
      updateFilterUI();
      fetchExpenses();
    });

    document.getElementById('clear-filter-btn')?.addEventListener('click', clearFilters);

    document.getElementById('expense-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'expense-modal') closeModal();
    });
    document.getElementById('view-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'view-modal') closeViewModal();
    });
    document.getElementById('delete-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'delete-modal') closeDeleteModal();
    });

    updateFilterUI();
    await fetchExpenses();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
  Expenses.init();
});
