import { columnTotal, detectCurrency } from './formula';

// Analytics derived from each book's grid. Columns are matched by keyword so
// imported sheets with slightly different headers still work.

export function findCol(columns, keyword) {
  return columns.findIndex((c) => (c || '').toLowerCase().includes(keyword));
}

// "Paid Amount" is the money column; "Amount Paid To" (a party) must not be
// mistaken for it, so prefer a header that is/starts with "paid".
export function findPaidCol(columns) {
  const strong = columns.findIndex((c) => {
    const n = (c || '').trim().toLowerCase();
    return n === 'paid amount' || n.startsWith('paid');
  });
  return strong !== -1 ? strong : findCol(columns, 'paid');
}

// "Amount Credit" is the money column; "Account Credit to" (a party) must not
// be mistaken for it, so prefer a header containing both "amount" and "credit".
export function findCreditCol(columns) {
  const strong = columns.findIndex((c) => {
    const n = (c || '').trim().toLowerCase();
    return n.includes('amount') && n.includes('credit');
  });
  return strong !== -1 ? strong : findCol(columns, 'credit');
}

/** Scan a column's cells for a currency symbol; returns '₹', '$', … or ''. */
function currencyInColumn(rows, c) {
  if (c < 0) return '';
  for (const row of rows) {
    const cur = detectCurrency(row[c]);
    if (cur) return cur;
  }
  return '';
}

export function safeParseGrid(gridData) {
  if (!gridData) return { columns: [], rows: [] };
  try {
    const g = JSON.parse(gridData);
    if (!Array.isArray(g.columns) || !Array.isArray(g.rows)) return { columns: [], rows: [] };
    return g;
  } catch {
    return { columns: [], rows: [] };
  }
}

/** Numbers for a single grid: record count, total credit, total paid, balance. */
export function analyzeGrid(grid) {
  const columns = grid?.columns ?? [];
  const rows = grid?.rows ?? [];
  const creditCol = findCreditCol(columns);
  const paidCol = findPaidCol(columns);
  const lastUpdatedCol = findCol(columns, 'last updated');
  const actionCol = findCol(columns, 'action');

  let records = 0;
  for (const row of rows) {
    const hasData = row.some(
      (cell, c) =>
        c !== lastUpdatedCol && c !== actionCol && String(cell ?? '').trim() !== ''
    );
    if (hasData) records += 1;
  }

  const credit = creditCol === -1 ? 0 : columnTotal(grid, creditCol);
  const paid = paidCol === -1 ? 0 : columnTotal(grid, paidCol);
  const currency = currencyInColumn(rows, creditCol) || currencyInColumn(rows, paidCol);
  return {
    records,
    credit,
    paid,
    balance: credit - paid,
    currency,
    hasMoney: creditCol !== -1 || paidCol !== -1,
  };
}

/** Per-book rows plus aggregate totals across every book. */
export function analyzeBooks(books) {
  const perBook = books.map((b) => {
    const grid = safeParseGrid(b.gridData);
    const a = analyzeGrid(grid);
    return {
      id: b.id,
      name: b.name,
      lastUpdatedBy: b.lastUpdatedBy,
      updatedAt: b.updatedAt,
      ownerEmail: b.ownerEmail,
      myAccess: b.myAccess,
      sharedWith: b.sharedWith || [],
      ...a,
    };
  });

  const totals = perBook.reduce(
    (acc, b) => ({
      books: acc.books + 1,
      records: acc.records + b.records,
      credit: acc.credit + b.credit,
      paid: acc.paid + b.paid,
      balance: acc.balance + b.balance,
    }),
    { books: 0, records: 0, credit: 0, paid: 0, balance: 0 }
  );

  const currency = perBook.find((b) => b.currency)?.currency || '';
  return { perBook, totals, currency };
}

/** Compact number formatting with thousands separators (no currency symbol). */
export function formatAmount(n) {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Amount with a leading currency symbol when one was detected. */
export function formatMoney(n, currency) {
  return `${currency || ''}${formatAmount(n)}`;
}
