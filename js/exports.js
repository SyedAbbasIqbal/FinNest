const Exports = (() => {

  function exportCSV() {
    const expenses = Reports.getFilteredExpenses();

    if (expenses.length === 0) {
      alert('No expenses to export.');
      return;
    }

    const headers = [
      'Expense Name',
      'Date',
      'Price',
      'Description'
    ];

    const rows = expenses.map((e) => [
      `"${(e.name || '').replace(/"/g, '""')}"`,
      Utils.formatDate(e.expense_date),
      'Rs. ' + Number(e.amount).toFixed(2),
      `"${(e.description || '').replace(/"/g, '""')}"`
    ]);

    const total = Utils.sumExpenses(expenses);

    rows.push([
      'TOTAL',
      '',
      'Rs. ' + total.toFixed(2),
      ''
    ]);

    const csv = [
      headers.join(','),
      ...rows.map((r) => r.join(','))
    ].join('\n');

    const blob = new Blob(
      [csv],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download =
      `finnest-expenses-${Utils.todayStr()}.csv`;

    link.click();

    URL.revokeObjectURL(url);
  }

  function exportPDF() {
    const expenses = Reports.getFilteredExpenses();

    if (expenses.length === 0) {
      alert('No expenses to export.');
      return;
    }

    const context = Reports.getExportContext();

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const total = Utils.sumExpenses(expenses);

    doc.setFontSize(20);
    doc.text('FinNest Expense Report', 14, 18);

    doc.setFontSize(10);
    doc.setTextColor(100);

    doc.text(
      `Generated: ${new Date().toLocaleString('en-IN')}`,
      14,
      26
    );

    doc.text(
      `Filter: ${context.presetLabel}`,
      14,
      32
    );

    doc.text(
      `Total Records: ${expenses.length}`,
      14,
      38
    );

    doc.setTextColor(0);

    const tableData = expenses.map((e) => [
    e.name || '-',
    Utils.formatDate(e.expense_date),
    'Rs. ' + Number(e.amount).toFixed(2),
    e.description || '-'
  ]);

    doc.autoTable({
      startY: 45,

      head: [[
        'Expense Name',
        'Date',
        'Price (Rs.)',
        'Description'
      ]],

      body: tableData,
      

      theme: 'grid',

      

      headStyles: {
        fillColor: [37, 99, 235],
        fontStyle: 'bold',
        halign: 'center'
      },

      footStyles: {
        fillColor: [230, 230, 230],
        textColor: [0, 0, 0],
        fontStyle: 'bold'
      },

      styles: {
        fontSize: 9,
        cellPadding: 4,
        lineWidth: 0.1
      },

      columnStyles: {
        0: {
          cellWidth: 45,
          halign: 'left'
        },

        1: {
          cellWidth: 35,
          halign: 'center'
        },

        2: {
          cellWidth: 30,
          halign: 'right'
        },

        3: {
          cellWidth: 75,
          halign: 'left'
        }
      }
    });

    const pageHeight = doc.internal.pageSize.height;
    const finalY = doc.lastAutoTable.finalY + 10;

    // If no space left, create new page
    if (finalY > pageHeight - 20) {
      doc.addPage();

      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');

      doc.text(
        `Grand Total: Rs. ${total.toFixed(2)}`,
        14,
        20
      );
    } else {
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');

      doc.text(
        `Grand Total: Rs. ${total.toFixed(2)}`,
        14,
        finalY
      );
    }

    doc.save(
      `finnest-expenses-${Utils.todayStr()}.pdf`
    );
  }

  function init() {
    document
      .getElementById('export-csv-btn')
      ?.addEventListener('click', exportCSV);

    document
      .getElementById('export-pdf-btn')
      ?.addEventListener('click', exportPDF);
  }

  return {
    init,
    exportCSV,
    exportPDF
  };

})();

document.addEventListener('DOMContentLoaded', () => {
  Exports.init();
});