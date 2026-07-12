const Dashboard = (() => {
  let allExpenses = [];
  let monthlyChart = null;
  let dailyChart = null;

  function renderSummaryCards(expenses) {
    const today = Utils.todayStr();
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    const week = Utils.getWeekRange();

    const setTotal = (id, amount) => {
      const el = document.getElementById(id);
      if (el) el.textContent = Utils.formatCurrency(amount);
    };

    setTotal('total-today', Utils.sumExpenses(expenses.filter((e) => e.expense_date === today)));
    setTotal('total-week', Utils.sumExpenses(expenses.filter((e) => Utils.isInRange(e.expense_date, week.start, week.end))));
    setTotal('total-month', Utils.sumExpenses(expenses.filter((e) => {
      const d = new Date(e.expense_date + 'T00:00:00');
      return d.getMonth() === month && d.getFullYear() === year;
    })));
    setTotal('total-year', Utils.sumExpenses(expenses.filter((e) => {
      const d = new Date(e.expense_date + 'T00:00:00');
      return d.getFullYear() === year;
    })));
    setTotal('total-overall', Utils.sumExpenses(expenses));
  }

  function renderRecentExpenses(expenses) {
    const list = document.getElementById('recent-list');
    const empty = document.getElementById('recent-empty');
    if (!list) return;

    const recent = expenses.slice(0, 5);
    list.innerHTML = '';

    if (recent.length === 0) {
      empty?.classList.remove('hidden');
      return;
    }

    empty?.classList.add('hidden');

    recent.forEach((expense) => {
      const li = document.createElement('li');
      li.className = 'recent-item';
      li.innerHTML = `
        <div class="recent-item-info">
          <div class="recent-item-name">${Utils.escapeHtml(expense.name)}</div>
          <div class="recent-item-date">${Utils.formatDate(expense.expense_date)}</div>
        </div>
        <div class="recent-item-amount">${Utils.formatCurrency(expense.amount)}</div>
      `;
      list.appendChild(li);
    });
  }

  function renderCharts(expenses) {
    const colors = Theme.getChartColors();
    renderMonthlyChart(expenses, colors);
    renderDailyChart(expenses, colors);
  }

  function renderMonthlyChart(expenses, colors) {
    const ctx = document.getElementById('monthly-chart');
    if (!ctx) return;

    const data = Utils.getMonthlyChartData(expenses, 12);
    if (monthlyChart) monthlyChart.destroy();

    monthlyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.map((m) => m.label),
        datasets: [{
          label: 'Monthly Spending',
          data: data.map((m) => m.total),
          backgroundColor: colors.bar + 'cc',
          borderColor: colors.bar,
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: Utils.getChartOptions(colors),
    });
  }

  function renderDailyChart(expenses, colors) {
    const ctx = document.getElementById('daily-chart');
    if (!ctx) return;

    const monthRange = Utils.getMonthRange();
    const monthExpenses = Utils.filterByDateRange(expenses, monthRange.start, monthRange.end);
    const data = Utils.getDailyChartData(monthExpenses);

    if (dailyChart) dailyChart.destroy();

    if (data.labels.length === 0) {
      dailyChart = new Chart(ctx, {
        type: 'line',
        data: { labels: ['No data'], datasets: [{ data: [0], borderColor: colors.line }] },
        options: Utils.getChartOptions(colors),
      });
      return;
    }

    dailyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.labels,
        datasets: [{
          label: 'Daily Spending',
          data: data.values,
          borderColor: colors.line,
          backgroundColor: colors.line + '33',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointHoverRadius: 6,
        }],
      },
      options: Utils.getChartOptions(colors),
    });
  }

  function destroyCharts() {
    if (monthlyChart) { monthlyChart.destroy(); monthlyChart = null; }
    if (dailyChart) { dailyChart.destroy(); dailyChart = null; }
  }

  async function init() {
    Nav.render('dashboard');
    await Auth.initAppPage();

    allExpenses = await Utils.fetchUserExpenses();
    renderSummaryCards(allExpenses);
    renderRecentExpenses(allExpenses);
    renderCharts(allExpenses);

    document.addEventListener('themechange', () => {
      renderCharts(allExpenses);
    });
  }

  return { init, destroyCharts };
})();

document.addEventListener('DOMContentLoaded', () => {
  Dashboard.init();
});
