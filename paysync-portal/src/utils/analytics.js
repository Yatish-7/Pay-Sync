import { columnTotal } from './formula';

// Analytics derived from each book's grid. Columns are matched by keyword so
// imported sheets with slightly different headers still work.

function findCol(columns, keyword) {
  return columns.findIndex((c) => (c || '').toLowerCase().includes(keyword));
}

// "Paid Amount" is the money column; "Amount Paid To" (a party) must not be
// mistaken for it, so prefer a header that is/starts with "paid".
function findPaidCol(columns) {
  const strong = columns.findIndex((c) => {
    const n = (c || '').trim().toLowerCase();
    return n === 'paid amount' || n.startsWith('paid');
  });
  return strong !== -1 ? strong : findCol(columns, 'paid');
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
  const creditCol = findCol(columns, 'credit');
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
  return {
    records,
    credit,
    paid,
    balance: credit - paid,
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

  return { perBook, totals };
}

/** Compact number formatting with thousands separators (no currency symbol). */
export function formatAmount(n) {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
