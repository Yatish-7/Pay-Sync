import { useState } from 'react';
import {
  displayCell,
  columnTotal,
  formatNumber,
  indexToColLetters,
  parseAmount,
  detectCurrency,
} from '../utils/formula';

const META_NAMES = ['action', 'last updated'];
const isMetaName = (name) => META_NAMES.includes((name || '').trim().toLowerCase());

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

/**
 * An editable spreadsheet grid with per-row provenance.
 *
 * Props:
 *   grid        -> { columns, rows, deleted? }
 *   onChange    -> called with the updated grid
 *   currentUser -> username used to stamp the "Action" column and deletions
 *
 * The "Action" column auto-fills with "Added by / Edited by" as rows are
 * edited; deleted rows move to a "Deleted records" log shown below the sheet.
 */
export default function SheetGrid({ grid, onChange, currentUser, readOnly = false }) {
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [colFilters, setColFilters] = useState({}); // { [colIndex]: 'query' }

  const columns = grid?.columns ?? [];
  const rows = grid?.rows ?? [];
  const deleted = grid?.deleted ?? [];
  const who = currentUser || 'someone';

  const actionIdx = columns.findIndex((c) => (c || '').trim().toLowerCase() === 'action');
  const lastIdx = columns.findIndex((c) => (c || '').trim().toLowerCase() === 'last updated');
  const isMeta = (c) => c === actionIdx || c === lastIdx;

  // Snapshot (at open) of which rows already held data = existing records.
  // Editing an existing record stamps "Edited by"; filling a blank/added row
  // stamps "Added by". Re-computed when the grid is re-keyed (open / import).
  const [existingRow, setExistingRow] = useState(() => {
    const cols = grid?.columns ?? [];
    const metaCols = new Set();
    cols.forEach((c, i) => {
      const n = (c || '').trim().toLowerCase();
      if (n === 'action' || n === 'last updated') metaCols.add(i);
    });
    return (grid?.rows ?? []).map((row) =>
      row.some((cell, ci) => !metaCols.has(ci) && String(cell ?? '').trim() !== '')
    );
  });

  const commit = (next) => onChange(next);

  const setCell = (r, c, value) => {
    let nextRows = rows.map((rr, ri) =>
      ri === r ? rr.map((cell, ci) => (ci === c ? value : cell)) : rr
    );
    // Stamp the Action column when a data cell is edited.
    if (actionIdx !== -1 && c !== actionIdx && c !== lastIdx) {
      const text = existingRow[r] ? `Edited by ${who}` : `Added by ${who}`;
      nextRows = nextRows.map((rr, ri) =>
        ri === r ? rr.map((cell, ci) => (ci === actionIdx ? text : cell)) : rr
      );
    }
    commit({ ...grid, rows: nextRows });
  };

  const setColumnName = (c, value) => {
    commit({ ...grid, columns: columns.map((name, ci) => (ci === c ? value : name)) });
  };

  const addRow = () => {
    setFilter(''); // show the new row even if a filter is active
    setExistingRow((w) => [...w, false]); // a freshly added row is new, not existing
    commit({ ...grid, rows: [...rows, columns.map(() => '')] });
  };

  const addColumn = () => {
    commit({
      ...grid,
      columns: [...columns, `Column ${columns.length + 1}`],
      rows: rows.map((row) => [...row, '']),
    });
  };

  const deleteRow = (r) => {
    const row = rows[r];
    const hasData = row.some((cell, c) => !isMeta(c) && String(cell ?? '').trim() !== '');
    const nextDeleted = hasData
      ? [...deleted, { columns: [...columns], cells: [...row], by: who, at: new Date().toISOString() }]
      : deleted;
    setExistingRow((w) => w.filter((_, i) => i !== r));
    commit({ ...grid, rows: rows.filter((_, ri) => ri !== r), deleted: nextDeleted });
  };

  const deleteColumn = (c) => {
    if (columns.length <= 1) return;
    commit({
      ...grid,
      columns: columns.filter((_, ci) => ci !== c),
      rows: rows.map((row) => row.filter((_, ci) => ci !== c)),
    });
  };

  const clearDeleted = () => commit({ ...grid, deleted: [] });

  const onCellKeyDown = (e, r, c) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditing(r + 1 < rows.length ? { r: r + 1, c } : null);
    } else if (e.key === 'Escape') {
      setEditing(null);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const nextC = columns.findIndex((_, ci) => ci > c && !isMeta(ci));
      if (nextC !== -1) setEditing({ r, c: nextC });
      else if (r + 1 < rows.length) setEditing({ r: r + 1, c: 0 });
      else setEditing(null);
    }
  };

  const isNumeric = (text) => text !== '' && !Number.isNaN(parseAmount(text));

  // Quick search across the whole sheet + per-column (Excel/Sheets-style) filters.
  const q = filter.trim().toLowerCase();
  const activeColFilters = Object.entries(colFilters).filter(([, v]) => String(v).trim() !== '');

  // A column filter matches by substring, or by a numeric condition like
  // ">1000", "<=500", "=250" for amounts.
  const matchCell = (value, f) => {
    const needle = String(f).trim();
    if (!needle) return true;
    const v = String(value ?? '');
    const m = needle.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
    if (m) {
      const num = parseAmount(v);
      if (Number.isNaN(num)) return false;
      const t = parseFloat(m[2]);
      if (m[1] === '>') return num > t;
      if (m[1] === '<') return num < t;
      if (m[1] === '>=') return num >= t;
      if (m[1] === '<=') return num <= t;
      return num === t;
    }
    return v.toLowerCase().includes(needle.toLowerCase());
  };

  const visibleRows = rows
    .map((_, i) => i)
    .filter((i) => {
      if (q && !rows[i].some((cell) => String(cell ?? '').toLowerCase().includes(q))) return false;
      for (const [c, fval] of activeColFilters) {
        if (!matchCell(displayCell(grid, i, Number(c)), fval)) return false;
      }
      return true;
    });

  const anyFilter = q !== '' || activeColFilters.length > 0;
  const clearAll = () => {
    setFilter('');
    setColFilters({});
  };

  // Currency symbol detected anywhere in the sheet's data cells (for the Σ row).
  const sheetCurrency = (() => {
    for (const row of rows) {
      for (let c = 0; c < row.length; c++) {
        const cur = detectCurrency(row[c]);
        if (cur) return cur;
      }
    }
    return '';
  })();

  const colTotal = (c) => {
    let t = 0;
    for (const r of visibleRows) {
      const n = parseAmount(displayCell(grid, r, c));
      if (!Number.isNaN(n)) t += n;
    }
    return t;
  };
  const colHasNumeric = (c) => visibleRows.some((r) => isNumeric(displayCell(grid, r, c)));

  // Only money columns get a Σ total — not S No., Date, or Remarks (even when a
  // number happens to appear in them). A header must name an amount, and the
  // party columns ("Amount Paid To" etc.) are excluded since they hold text.
  const AMOUNT_HINTS = ['amount', 'credit', 'paid', 'debit', 'balance', 'due', 'total', 'price', 'cost'];
  const isAmountColumn = (c) => {
    const h = (grid.columns?.[c] || '').trim().toLowerCase();
    if (!h) return false;
    if (
      h.includes('remark') ||
      h.includes('date') ||
      h.includes('name') ||
      h.includes('action') ||
      h.includes('updated') ||
      h.startsWith('s no') ||
      h.startsWith('sno')
    ) {
      return false;
    }
    return AMOUNT_HINTS.some((k) => h.includes(k));
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[12rem] max-w-xs">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Quick search…"
            className="input pl-9 py-2 text-sm"
          />
        </div>
        <button
          onClick={() => setShowFilters((s) => !s)}
          className={`btn px-3 py-2 text-sm ${
            showFilters || activeColFilters.length ? 'btn-primary' : 'btn-ghost'
          }`}
        >
          🔽 Column filters{activeColFilters.length ? ` · ${activeColFilters.length}` : ''}
        </button>
        {anyFilter && (
          <>
            <span className="text-xs text-slate-400">
              {visibleRows.length} of {rows.length} rows
            </span>
            <button
              onClick={clearAll}
              className="text-xs font-medium text-slate-400 hover:text-slate-700"
            >
              Clear all
            </button>
          </>
        )}
      </div>

      <div className="overflow-auto card">
        <table className="border-collapse min-w-full text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-slate-50 border-b border-slate-200 w-12 text-slate-400 font-medium">
                #
              </th>
              {columns.map((name, c) => (
                <th
                  key={c}
                  className={`border-b border-slate-200 px-1 py-1 min-w-[9rem] ${
                    isMeta(c) ? 'bg-brand-50/50' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400 w-4 text-center">
                      {indexToColLetters(c)}
                    </span>
                    <input
                      value={name}
                      onChange={(e) => setColumnName(c, e.target.value)}
                      readOnly={readOnly}
                      className="flex-1 bg-transparent font-semibold text-slate-700 px-1 py-0.5 rounded focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-400 min-w-0"
                    />
                    {!readOnly && (
                      <button
                        title="Delete column"
                        onClick={() => deleteColumn(c)}
                        className="text-slate-300 hover:text-red-500 px-1"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
            {showFilters && (
              <tr>
                <th className="sticky left-0 z-10 bg-slate-100 border-b border-slate-200 text-center text-slate-300 text-xs">
                  ⌄
                </th>
                {columns.map((_, c) => (
                  <th key={c} className="border-b border-slate-200 bg-slate-100 px-1 py-1">
                    <input
                      value={colFilters[c] || ''}
                      onChange={(e) =>
                        setColFilters((prev) => ({ ...prev, [c]: e.target.value }))
                      }
                      placeholder="Filter…"
                      className="w-full text-xs font-normal rounded border border-slate-200 bg-white px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-brand-400 min-w-0"
                    />
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {visibleRows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="border-b border-slate-100 px-4 py-6 text-center text-sm text-slate-400"
                >
                  No rows match “{filter}”.
                </td>
              </tr>
            )}
            {visibleRows.map((r) => {
              const row = rows[r];
              return (
              <tr key={r} className="group hover:bg-brand-50/30 transition-colors">
                <td className="sticky left-0 z-10 bg-white group-hover:bg-brand-50/30 border-b border-r border-slate-100 text-center text-slate-400 text-xs">
                  <div className="flex items-center justify-center gap-1">
                    <span>{r + 1}</span>
                    {!readOnly && (
                      <button
                        title="Delete row"
                        onClick={() => deleteRow(r)}
                        className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </td>
                {columns.map((_, c) => {
                  const raw = row[c] ?? '';
                  if (isMeta(c)) {
                    return (
                      <td key={c} className="border-b border-slate-100 px-2 py-1.5 bg-brand-50/20">
                        <span className="text-xs text-brand-700/80 italic">{raw || ' '}</span>
                      </td>
                    );
                  }
                  const isEditing = editing && editing.r === r && editing.c === c;
                  const shown = displayCell(grid, r, c);
                  const align = isNumeric(shown) ? 'text-right' : 'text-left';
                  return (
                    <td key={c} className="border-b border-slate-100 p-0">
                      {isEditing && !readOnly ? (
                        <input
                          autoFocus
                          value={raw}
                          onChange={(e) => setCell(r, c, e.target.value)}
                          onBlur={() => setEditing(null)}
                          onKeyDown={(e) => onCellKeyDown(e, r, c)}
                          className="w-full px-2 py-1.5 bg-white outline-none ring-2 ring-brand-500 ring-inset"
                        />
                      ) : (
                        <div
                          onClick={() => !readOnly && setEditing({ r, c })}
                          className={`px-2 py-1.5 min-h-[2rem] ${readOnly ? 'cursor-default' : 'cursor-cell'} ${align} ${
                            raw.startsWith('=') ? 'text-brand-700 font-medium' : ''
                          } ${shown === '#ERR' ? 'text-red-500' : ''}`}
                        >
                          {shown || ' '}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
              );
            })}
            {/* Totals row */}
            <tr>
              <td className="sticky left-0 z-10 bg-brand-50 border-t border-slate-200 text-center text-[10px] font-bold text-brand-700">
                Σ
              </td>
              {columns.map((_, c) => {
                const showTotal = !isMeta(c) && isAmountColumn(c) && colHasNumeric(c);
                const total = showTotal ? colTotal(c) : null;
                return (
                  <td
                    key={c}
                    className="border-t border-slate-200 bg-brand-50 px-2 py-1.5 text-right font-bold text-brand-800"
                  >
                    {total !== null ? sheetCurrency + formatNumber(total) : ' '}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>

        <div className="flex gap-2 p-2 bg-slate-50/70 border-t border-slate-200">
          {readOnly ? (
            <span className="text-xs text-slate-500 px-1 py-1.5">
              👁 View-only access — editing is disabled.
            </span>
          ) : (
            <>
              <button onClick={addRow} className="btn btn-ghost px-3 py-1.5 text-sm">
                + Add row
              </button>
              <button onClick={addColumn} className="btn btn-ghost px-3 py-1.5 text-sm">
                + Add column
              </button>
              <span className="ml-auto self-center text-xs text-slate-400 pr-1 hidden sm:block">
                Tip: type <code className="text-brand-600">=A1-B1</code> or{' '}
                <code className="text-brand-600">=SUM(A1:A5)</code>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Deleted records — shown outside the sheet */}
      {deleted.length > 0 && (
        <div className="card p-4 animate-fadeUp">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              🗑️ Deleted records
              <span className="text-xs font-semibold bg-red-50 text-red-600 rounded-full px-2 py-0.5">
                {deleted.length}
              </span>
            </h3>
            {!readOnly && (
              <button
                onClick={clearDeleted}
                className="text-xs font-medium text-slate-400 hover:text-red-600"
              >
                Clear log
              </button>
            )}
          </div>
          <div className="space-y-2">
            {deleted.map((d, i) => (
              <div
                key={i}
                className="rounded-xl border border-red-100 bg-red-50/40 px-3.5 py-2.5"
              >
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm">
                  {d.cells.map((cell, ci) => {
                    const header = d.columns?.[ci];
                    if (!String(cell ?? '').trim() || isMetaName(header)) return null;
                    return (
                      <span key={ci}>
                        <span className="text-slate-400">{header || `C${ci + 1}`}:</span>{' '}
                        <span className="text-slate-700 font-medium line-through decoration-red-300">
                          {cell}
                        </span>
                      </span>
                    );
                  })}
                </div>
                <div className="text-xs text-red-500 mt-1 font-medium">
                  Deleted by {d.by} · {formatTime(d.at)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
