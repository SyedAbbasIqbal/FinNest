const Utils = (() => {
  const currencyFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  });

  function formatCurrency(amount) {
    return currencyFormatter.format(Number(amount));
  }

  function formatDate(dateStr) {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function todayStr() {
  return formatLocalDate(new Date());
}

  function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

  function getWeekRange() {
  const now = new Date();

  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return {
    start: formatLocalDate(monday),
    end: formatLocalDate(sunday)
  };
}

 function getMonthRange() {
  const now = new Date();

  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );

  const end = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0
  );

  return {
    start: formatLocalDate(start),
    end: formatLocalDate(end)
  };
}

function getYearRange() {
  const year = new Date().getFullYear();

  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`
  };
}

  function getTodayRange() {
    const today = todayStr();
    return { start: today, end: today };
  }

  function isInRange(dateStr, start, end) {
    return dateStr >= start && dateStr <= end;
  }

  function filterByDateRange(expenses, from, to) {
    return expenses.filter((e) => {
      if (from && e.expense_date < from) return false;
      if (to && e.expense_date > to) return false;
      return true;
    });
  }

  function sumExpenses(expenses) {
    return expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  }

  async function fetchUserExpenses({ from, to } = {}) {
    App.showLoading(true);

    let query = window.supabaseClient
      .from('expenses')
      .select('*')
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (from) query = query.gte('expense_date', from);
    if (to) query = query.lte('expense_date', to);

    const { data, error } = await query;
    App.showLoading(false);

    if (error) {
      console.error('Fetch error:', error);
      return [];
    }

    return data || [];
  }

  function getChartOptions(colors) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label(ctx) {
              return formatCurrency(ctx.parsed.y ?? ctx.parsed);
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: colors.text },
          grid: { color: colors.grid },
        },
        y: {
          ticks: {
            color: colors.text,
            callback(value) {
              return '₹' + Number(value).toLocaleString('en-IN');
            },
          },
          grid: { color: colors.grid },
          beginAtZero: true,
        },
      },
    };
  }

  function getMonthlyChartData(expenses, monthCount = 12) {
    const months = [];
    const now = new Date();

    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        total: 0,
      });
    }

    expenses.forEach((e) => {
      const d = new Date(e.expense_date + 'T00:00:00');
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = months.find((m) => m.key === key);
      if (bucket) bucket.total += Number(e.amount);
    });

    return months;
  }

  function getDailyChartData(expenses) {
    const sorted = [...expenses].sort((a, b) => a.expense_date.localeCompare(b.expense_date));
    const map = new Map();

    sorted.forEach((e) => {
      const current = map.get(e.expense_date) || 0;
      map.set(e.expense_date, current + Number(e.amount));
    });

    const entries = Array.from(map.entries());
    return {
      labels: entries.map(([date]) => {
        const d = new Date(date + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      }),
      values: entries.map(([, total]) => total),
    };
  }

  function getFilterLabel(preset, from, to) {
    const labels = {
      today: 'Today',
      week: 'This Week',
      month: 'This Month',
      year: 'This Year',
      custom: 'Custom Date Range',
      all: 'All Time',
    };
    if (preset && preset !== 'custom' && preset !== 'all') {
      return labels[preset] || preset;
    }
    if (from || to) {
      return `Date: ${from || 'start'} to ${to || 'end'}`;
    }
    return labels.all;
  }

  return {
    formatCurrency,
    formatDate,
    formatDateTime,
    escapeHtml,
    todayStr,
    getWeekRange,
    getMonthRange,
    getYearRange,
    getTodayRange,
    isInRange,
    filterByDateRange,
    sumExpenses,
    fetchUserExpenses,
    getChartOptions,
    getMonthlyChartData,
    getDailyChartData,
    getFilterLabel,
  };
})();
