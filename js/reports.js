const Reports = (() => {
  let filteredExpenses = [];
  let allExpenses = [];
  let currentPreset = 'all';
  let dateFrom = '';
  let dateTo = '';
  let dailyChart = null;
  let monthlyChart = null;
  let monthBarChart = null;
  let monthLineChart = null;
  let analysisChart = null;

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

  async function fetchAndRender() {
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
    allExpenses = await Utils.fetchUserExpenses();

    filteredExpenses = await Utils.fetchUserExpenses({ from: dateFrom || undefined, to: dateTo || undefined });
    renderAnalytics(filteredExpenses);
    renderCharts(filteredExpenses);
    renderDetailedReport(filteredExpenses);
  }

  function renderAnalytics(expenses) {
    const total = Utils.sumExpenses(expenses);
    const count = expenses.length;

    const uniqueDays = new Set(expenses.map((e) => e.expense_date)).size;
    const avgDaily = uniqueDays > 0 ? total / uniqueDays : 0;

    let highest = 0;
    let lowest = 0;
    if (count > 0) {
      const amounts = expenses.map((e) => Number(e.amount));
      highest = Math.max(...amounts);
      lowest = Math.min(...amounts);
    }

    const setVal = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setVal('stat-total', Utils.formatCurrency(total));
    setVal('stat-avg-daily', Utils.formatCurrency(avgDaily));
    setVal('stat-highest', count > 0 ? Utils.formatCurrency(highest) : '—');
    setVal('stat-lowest', count > 0 ? Utils.formatCurrency(lowest) : '—');
    setVal('stat-records', String(count));
  }

 function renderCharts(expenses) {
  const colors = Theme.getChartColors();

  const generalSection =
    document.getElementById('general-chart-section');

  const monthSection =
    document.getElementById('month-charts-section');

  if (currentPreset === 'month') {
    if (generalSection) generalSection.style.display = 'none';
    if (monthSection) monthSection.style.display = 'grid';

    renderMonthCharts(expenses, colors);
    return;
  }

  if (monthSection) monthSection.style.display = 'none';
  if (generalSection) generalSection.style.display = 'block';

  renderAnalysisChart(expenses, colors);
}
function renderMonthCharts(expenses, colors) {

  const barCtx = document.getElementById('month-bar-chart');
  const lineCtx = document.getElementById('month-line-chart');

  if (!barCtx || !lineCtx) return;

  if (monthBarChart) monthBarChart.destroy();
  if (monthLineChart) monthLineChart.destroy();

  // -------------------------------
  // Chart 1 - Daily Expense Trend
  // -------------------------------

  const daily = Utils.getDailyChartData(expenses);

 monthLineChart = new Chart(lineCtx, {
  type: 'line',

  plugins: [ChartDataLabels],

  data: {
    labels: daily.labels,
    datasets: [{
      label: 'Daily Expense',
      data: daily.values,
      borderColor: colors.line,
      backgroundColor: colors.line + '22',
      fill: true,
      tension: 0.35,
      pointRadius: 5,
      pointHoverRadius: 7
    }]
  },

  options: {
    ...Utils.getChartOptions(colors),

    plugins: {
      ...Utils.getChartOptions(colors).plugins,

      datalabels: {
        anchor: 'end',
        align: 'top',
        color: colors.text,

        font: {
          size: 9,
          weight: 'bold'
        },

        formatter: (value) => value
      }
    }
  }
});

  // -------------------------------
  // Chart 2 - Monthly Comparison
  // -------------------------------

  const months = Utils.getMonthlyChartData(allExpenses);

  monthBarChart = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: months.map(m => m.label),
      datasets: [{
        label: 'Monthly Expense',
        data: months.map(m => m.total),
        backgroundColor: colors.bar + 'cc',
        borderRadius: 6
      }]
    },
    options: Utils.getChartOptions(colors)
  });

}

  function renderAnalysisChart(expenses, colors) {
  const ctx = document.getElementById('analysis-chart');
  const title = document.getElementById('general-chart-title');

  if (!ctx) return;

  if (analysisChart) {
    analysisChart.destroy();
    analysisChart = null;
  }

  const data = Utils.getDailyChartData(expenses);

  if (currentPreset === 'year') {
    title.textContent = 'Yearly Expense Analysis';

    const monthMap = new Map();

    expenses.forEach((e) => {
      const d = new Date(e.expense_date + 'T00:00:00');

      const label = d.toLocaleDateString('en-IN', {
        month: 'short'
      });

      monthMap.set(
        label,
        (monthMap.get(label) || 0) + Number(e.amount)
      );
    });

    analysisChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: [...monthMap.keys()],
        datasets: [{
          label: 'Expenses',
          data: [...monthMap.values()]
        }]
      },
      options: Utils.getChartOptions(colors)
    });

    return;
  }

  title.textContent =
    currentPreset === 'week'
      ? 'Weekly Expense Trend'
      : currentPreset === 'today'
      ? 'Today Expense Trend'
      : 'Custom Expense Trend';

  analysisChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.labels,
      datasets: [{
        label: 'Expenses',
        data: data.values,
        borderColor: colors.line,
        backgroundColor: colors.line + '33',
        fill: true,
        tension: 0.3
      }]
    },
    options: Utils.getChartOptions(colors)
  });
}
  function renderDetailedReport(expenses) {
  const container = document.getElementById('report-container');
  const summary = document.getElementById('report-summary');

  if (!container) return;

  container.innerHTML = '';

  if (expenses.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No expenses found.</p>
      </div>
    `;
    return;
  }

  // YEAR REPORT
  if (currentPreset === 'year') {
    const total = Utils.sumExpenses(expenses);

    container.innerHTML = `
      <div class="report-group">

        <div class="report-group-header">
          <span>${new Date().getFullYear()}</span>
          <span>${Utils.formatCurrency(total)}</span>
        </div>

        ${expenses.map(item => `
          <div class="report-row">
            <span>
              ${Utils.formatDate(item.expense_date)}
              - ${item.name}
            </span>

            <span>
              ${Utils.formatCurrency(item.amount)}
            </span>
          </div>
        `).join('')}

        <div class="report-total">
          <span>Total</span>
          <span>${Utils.formatCurrency(total)}</span>
        </div>

      </div>
    `;

    if (summary) {
      summary.textContent =
        `${expenses.length} records | ${Utils.formatCurrency(total)}`;
    }

    return;
  }

  // MONTH REPORT
  if (currentPreset === 'month') {
    const total = Utils.sumExpenses(expenses);

    const firstDate = new Date(dateFrom + 'T00:00:00');

    container.innerHTML = `
      <div class="report-group">

        <div class="report-group-header">
          <span>
            ${firstDate.toLocaleDateString('en-IN', {
              month: 'long',
              year: 'numeric'
            })}
          </span>

          <span>${Utils.formatCurrency(total)}</span>
        </div>

        ${expenses.map(item => `
          <div class="report-row">
            <span>
              ${new Date(item.expense_date + 'T00:00:00')
                .toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric'
                })}
              - ${item.name}
            </span>

            <span>${Utils.formatCurrency(item.amount)}</span>
          </div>
        `).join('')}

        <div class="report-total">
          <span>Total</span>
          <span>${Utils.formatCurrency(total)}</span>
        </div>

      </div>
    `;

    if (summary) {
      summary.textContent =
        `${expenses.length} records | ${Utils.formatCurrency(total)}`;
    }

    return;
  }

  // CUSTOM DATE HEADER
  if (currentPreset === 'custom' && dateFrom && dateTo) {
    container.insertAdjacentHTML(
      'beforeend',
      `
      <div class="report-group">
        <div class="report-group-header">
          <span>
            From: ${Utils.formatDate(dateFrom)}
            &nbsp;&nbsp; | &nbsp;&nbsp;
            To: ${Utils.formatDate(dateTo)}
          </span>
        </div>
      </div>
      `
    );
  }

  const groups = {};

  expenses.forEach((expense) => {
    let key;

    const d = new Date(expense.expense_date + 'T00:00:00');

    const dayName = d.toLocaleDateString('en-IN', {
      weekday: 'long'
    });

    const dateText = Utils.formatDate(expense.expense_date);

    if (currentPreset === 'week') {
      key = `${dayName} ${dateText}`;
    } else if (currentPreset === 'today') {
      key = dateText;
    } else if (currentPreset === 'custom') {
      key = dateText;
    } else {
      key = dateText;
    }

    if (!groups[key]) groups[key] = [];
    groups[key].push(expense);
  });

  let grandTotal = 0;

  Object.entries(groups).forEach(([groupName, items]) => {
    const groupTotal = items.reduce(
      (sum, item) => sum + Number(item.amount),
      0
    );

    grandTotal += groupTotal;

    const html = `
      <div class="report-group">
        <div class="report-group-header">
          <span>${groupName}</span>
          <span>${Utils.formatCurrency(groupTotal)}</span>
        </div>

        ${items.map(item => `
          <div class="report-row">
            <span>${item.name}</span>
            <span>${Utils.formatCurrency(item.amount)}</span>
          </div>
        `).join('')}

        <div class="report-total">
          <span>Total</span>
          <span>${Utils.formatCurrency(groupTotal)}</span>
        </div>
      </div>
    `;

    container.insertAdjacentHTML('beforeend', html);
  });

  container.insertAdjacentHTML(
    'beforeend',
    `
    <div class="report-group">
      <div class="report-total">
        <span>Grand Total</span>
        <span>${Utils.formatCurrency(grandTotal)}</span>
      </div>
    </div>
    `
  );

  if (summary) {
    summary.textContent =
      `${expenses.length} records | ${Utils.formatCurrency(grandTotal)}`;
  }
}
  
  function getFilteredExpenses() {
    return filteredExpenses;
  }

  function getExportContext() {
    return {
      from: dateFrom,
      to: dateTo,
      preset: currentPreset,
      presetLabel: Utils.getFilterLabel(currentPreset, dateFrom, dateTo),
    };
  }

  function setPreset(preset) {
    currentPreset = preset;
    updateFilterUI();
    if (preset !== 'custom') {
      fetchAndRender();
    }
  }

  function clearFilters() {
    currentPreset = 'all';
    document.getElementById('date-from').value = '';
    document.getElementById('date-to').value = '';
    updateFilterUI();
    fetchAndRender();
  }

  async function init() {
    Nav.render('reports');
    await Auth.initAppPage();

    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => setPreset(chip.dataset.preset));
    });

    document.getElementById('apply-filter-btn')?.addEventListener('click', () => {
      currentPreset = 'custom';
      updateFilterUI();
      fetchAndRender();
    });

    document.getElementById('clear-filter-btn')?.addEventListener('click', clearFilters);

    document.addEventListener('themechange', () => {
      renderCharts(filteredExpenses);
    });

    updateFilterUI();
    await fetchAndRender();
  }

  return { init, getFilteredExpenses, getExportContext };
})();

document.addEventListener('DOMContentLoaded', () => {
  Reports.init();
});
