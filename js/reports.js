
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
      chip.classList.toggle(
        'active',
        chip.dataset.preset === currentPreset
      );
    });

    const customDates = document.getElementById('custom-dates');

    if (customDates) {
      customDates.classList.toggle(
        'hidden',
        currentPreset !== 'custom'
      );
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

    filteredExpenses = await Utils.fetchUserExpenses({
      from: dateFrom || undefined,
      to: dateTo || undefined
    });

    renderAnalytics(filteredExpenses);
    renderCharts(filteredExpenses);
    renderDetailedReport(filteredExpenses);
  }

  function renderAnalytics(expenses) {
    const total = Utils.sumExpenses(expenses);
    const count = expenses.length;

    const uniqueDays = new Set(
      expenses.map((expense) => expense.expense_date)
    ).size;

    const avgDaily = uniqueDays > 0 ? total / uniqueDays : 0;

    let highest = 0;
    let lowest = 0;

    if (count > 0) {
      const amounts = expenses.map((expense) =>
        Number(expense.amount)
      );

      highest = Math.max(...amounts);
      lowest = Math.min(...amounts);
    }

    const setVal = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    setVal('stat-total', Utils.formatCurrency(total));
    setVal('stat-avg-daily', Utils.formatCurrency(avgDaily));
    setVal(
      'stat-highest',
      count > 0 ? Utils.formatCurrency(highest) : '—'
    );
    setVal(
      'stat-lowest',
      count > 0 ? Utils.formatCurrency(lowest) : '—'
    );
    setVal('stat-records', String(count));
  }

  // -------------------------------
  // CHART HELPERS
  // -------------------------------

  function parseLocalDate(dateString) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
  }

  function getGradient(ctx, chartArea, colors) {
    if (!chartArea) return colors.bar;

    const gradient = ctx.createLinearGradient(
      0,
      chartArea.bottom,
      0,
      chartArea.top
    );

    gradient.addColorStop(0, colors.bar);
    gradient.addColorStop(1, colors.line);

    return gradient;
  }

  function getGradientDataset(ctx, label, values, colors) {
    return {
      label,
      data: values,

      backgroundColor: (context) => {
        const chart = context.chart;

        return getGradient(
          chart.ctx,
          chart.chartArea,
          colors
        );
      },

      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 7,
      borderSkipped: false,
      maxBarThickness: 48
    };
  }

  function getBarOptions(colors) {
    const baseOptions = Utils.getChartOptions(colors);

    return {
      ...baseOptions,

      responsive: true,
      maintainAspectRatio: false,

      interaction: {
        mode: 'index',
        intersect: false
      },

      plugins: {
        ...baseOptions.plugins,

        legend: {
          display: false
        },

        tooltip: {
          enabled: true,

          callbacks: {
            label: (context) =>
              `${context.dataset.label}: ${Utils.formatCurrency(
                context.raw || 0
              )}`
          }
        },

        datalabels: {
          display: true,
          anchor: 'end',
          align: 'top',
          color: colors.text,
          clamp: true,

          font: {
            size: 10,
            weight: 'bold'
          },

          formatter: (value) =>
            Utils.formatCurrency(value)
        }
      },

      scales: {
        ...baseOptions.scales,

        y: {
          ...baseOptions.scales?.y,
          beginAtZero: true,

          ticks: {
            ...baseOptions.scales?.y?.ticks,

            callback: (value) =>
              Utils.formatCurrency(value)
          }
        }
      }
    };
  }

  function destroyAnalysisChart() {
    if (analysisChart) {
      analysisChart.destroy();
      analysisChart = null;
    }
  }

  function destroyMonthCharts() {
    if (monthBarChart) {
      monthBarChart.destroy();
      monthBarChart = null;
    }

    if (monthLineChart) {
      monthLineChart.destroy();
      monthLineChart = null;
    }
  }

  // -------------------------------
  // MAIN CHART ROUTER
  // -------------------------------

  function renderCharts(expenses) {
    const colors = Theme.getChartColors();

    const generalSection =
      document.getElementById('general-chart-section');

    const monthSection =
      document.getElementById('month-charts-section');

    if (monthSection) monthSection.style.display = 'none';
    if (generalSection) generalSection.style.display = 'block';

    if (currentPreset === 'month') {
      destroyAnalysisChart();

      if (generalSection) {
        generalSection.style.display = 'none';
      }

      if (monthSection) {
        monthSection.style.display = 'grid';
      }

      renderMonthCharts(expenses, colors);
      return;
    }

    destroyMonthCharts();

    if (currentPreset === 'today') {
      renderTodayChart(colors);
    } else if (currentPreset === 'week') {
      renderWeekChart(expenses, colors);
    } else if (
      currentPreset === 'year' ||
      currentPreset === 'all'
    ) {
      renderYearChart(colors);
    } else {
      renderCustomChart(expenses, colors);
    }
  }


  // -------------------------------
  // TODAY CHART
  // Day Before Yesterday / Yesterday / Today
  // -------------------------------

  function renderTodayChart(colors) {
    const ctx = document.getElementById('analysis-chart');
    const title = document.getElementById('general-chart-title');

    if (!ctx) return;

    destroyAnalysisChart();

    if (title) {
      title.textContent =
        'Last 3 Days Expenses';
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dates = [
      addDays(today, -2),
      addDays(today, -1),
      today
    ];

    const labels = [
      'Day Before Yesterday',
      'Yesterday',
      'Today'
    ];

    const totals = dates.map((date) => {
      const key = toDateKey(date);

      return allExpenses
        .filter((expense) => expense.expense_date === key)
        .reduce(
          (sum, expense) =>
            sum + Number(expense.amount || 0),
          0
        );
    });

    analysisChart = new Chart(ctx, {
      type: 'bar',
      plugins: [ChartDataLabels],

      data: {
        labels,

        datasets: [
          getGradientDataset(
            ctx,
            'Daily Expense',
            totals,
            colors
          )
        ]
      },

      options: getBarOptions(colors)
    });
  }


  // -------------------------------
  // WEEK CHART
  // Monday to Sunday
  // -------------------------------

  function renderWeekChart(expenses, colors) {
    const ctx = document.getElementById('analysis-chart');
    const title = document.getElementById('general-chart-title');

    if (!ctx) return;

    destroyAnalysisChart();

    if (title) {
      title.textContent =
        'Weekly Expense — Day-wise Breakdown';
    }

    const range = Utils.getWeekRange();
    const start = parseLocalDate(range.start);

    const dates = Array.from(
      { length: 7 },
      (_, index) => addDays(start, index)
    );

    const labels = dates.map((date) =>
      date.toLocaleDateString('en-IN', {
        weekday: 'short'
      })
    );

    const totals = dates.map((date) => {
      const key = toDateKey(date);

      return expenses
        .filter((expense) => expense.expense_date === key)
        .reduce(
          (sum, expense) =>
            sum + Number(expense.amount || 0),
          0
        );
    });

    analysisChart = new Chart(ctx, {
      type: 'bar',
      plugins: [ChartDataLabels],

      data: {
        labels,

        datasets: [
          getGradientDataset(
            ctx,
            'Daily Expense',
            totals,
            colors
          )
        ]
      },

      options: getBarOptions(colors)
    });
  }

  // -------------------------------
  // YEAR / ALL CHART
  // Year-wise comparison
  // -------------------------------

  function renderYearChart(colors) {
    const ctx = document.getElementById('analysis-chart');
    const title = document.getElementById('general-chart-title');

    if (!ctx) return;

    destroyAnalysisChart();

    if (title) {
      title.textContent = 'Year-wise Expense Comparison';
    }

    const yearMap = new Map();

    allExpenses.forEach((expense) => {
      if (!expense.expense_date) return;

      const year = expense.expense_date.substring(0, 4);
      const amount = Number(expense.amount || 0);

      yearMap.set(
        year,
        (yearMap.get(year) || 0) + amount
      );
    });

    const years = [...yearMap.keys()].sort();

    const totals = years.map((year) =>
      yearMap.get(year)
    );

    analysisChart = new Chart(ctx, {
      type: 'bar',
      plugins: [ChartDataLabels],

      data: {
        labels: years,

        datasets: [
          getGradientDataset(
            ctx,
            'Yearly Expense',
            totals,
            colors
          )
        ]
      },

      options: getBarOptions(colors)
    });
  }

  // -------------------------------
  // CUSTOM DATE CHART
  // -------------------------------

  function renderCustomChart(expenses, colors) {
    const ctx = document.getElementById('analysis-chart');
    const title = document.getElementById('general-chart-title');

    if (!ctx) return;

    destroyAnalysisChart();

    if (title) {
      title.textContent =
        'Custom Date Range — Daily Expenses';
    }

    const dailyMap = new Map();

    expenses.forEach((expense) => {
      const date = expense.expense_date;

      if (!date) return;

      dailyMap.set(
        date,
        (dailyMap.get(date) || 0) +
          Number(expense.amount || 0)
      );
    });

    const dates = [...dailyMap.keys()].sort();

    const labels = dates.map((date) =>
      parseLocalDate(date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short'
      })
    );

    const totals = dates.map((date) =>
      dailyMap.get(date)
    );

    analysisChart = new Chart(ctx, {
      type: 'bar',
      plugins: [ChartDataLabels],

      data: {
        labels,

        datasets: [
          getGradientDataset(
            ctx,
            'Daily Expense',
            totals,
            colors
          )
        ]
      },

      options: getBarOptions(colors)
    });
  }

  // -------------------------------
  // MONTH CHARTS
  // Existing monthly charts
  // -------------------------------

  function renderMonthCharts(expenses, colors) {
    const barCtx =
      document.getElementById('month-bar-chart');

    const lineCtx =
      document.getElementById('month-line-chart');

    if (!barCtx || !lineCtx) return;

    destroyMonthCharts();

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

    const months =
      Utils.getMonthlyChartData(allExpenses);

    monthBarChart = new Chart(barCtx, {
      type: 'bar',
      plugins: [ChartDataLabels],

      data: {
        labels: months.map((month) => month.label),

        datasets: [{
          label: 'Monthly Expense',
          data: months.map((month) => month.total),

          backgroundColor: (context) =>
            getGradient(
              context.chart.ctx,
              context.chart.chartArea,
              colors
            ),

          borderColor: colors.line,
          borderRadius: 6
        }]
      },

      options: getBarOptions(colors)
    });
  }

  // -------------------------------
  // DETAILED REPORT
  // -------------------------------

  function renderDetailedReport(expenses) {
    const container =
      document.getElementById('report-container');

    const summary =
      document.getElementById('report-summary');

    if (!container) return;

    container.innerHTML = '';

    if (expenses.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No expenses found.</p>
        </div>
      `;

      if (summary) summary.textContent = '0 records';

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

          ${expenses.map((item) => `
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
      const firstDate = parseLocalDate(dateFrom);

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

          ${expenses.map((item) => `
            <div class="report-row">
              <span>
                ${parseLocalDate(item.expense_date)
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

      const date = parseLocalDate(expense.expense_date);

      const dayName = date.toLocaleDateString('en-IN', {
        weekday: 'long'
      });

      const dateText =
        Utils.formatDate(expense.expense_date);

      if (currentPreset === 'week') {
        key = `${dayName} ${dateText}`;
      } else {
        key = dateText;
      }

      if (!groups[key]) groups[key] = [];

      groups[key].push(expense);
    });

    let grandTotal = 0;

    Object.entries(groups).forEach(([groupName, items]) => {
      const groupTotal = items.reduce(
        (sum, item) =>
          sum + Number(item.amount),
        0
      );

      grandTotal += groupTotal;

      const html = `
        <div class="report-group">

          <div class="report-group-header">
            <span>${groupName}</span>
            <span>${Utils.formatCurrency(groupTotal)}</span>
          </div>

          ${items.map((item) => `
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

  // -------------------------------
  // EXPORT SUPPORT
  // -------------------------------

  function getFilteredExpenses() {
    return filteredExpenses;
  }

  function getExportContext() {
    return {
      from: dateFrom,
      to: dateTo,
      preset: currentPreset,
      presetLabel: Utils.getFilterLabel(
        currentPreset,
        dateFrom,
        dateTo
      )
    };
  }

  // -------------------------------
  // FILTER CONTROLS
  // -------------------------------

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
      chip.addEventListener('click', () => {
        setPreset(chip.dataset.preset);
      });
    });

    document
      .getElementById('apply-filter-btn')
      ?.addEventListener('click', () => {
        currentPreset = 'custom';
        updateFilterUI();
        fetchAndRender();
      });

    document
      .getElementById('clear-filter-btn')
      ?.addEventListener('click', clearFilters);

    document.addEventListener('themechange', () => {
      renderCharts(filteredExpenses);
    });

    updateFilterUI();

    await fetchAndRender();
  }

  return {
    init,
    getFilteredExpenses,
    getExportContext
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  Reports.init();
});
