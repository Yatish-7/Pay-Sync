import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { booksApi } from '../api/books';
import SheetGrid from '../components/SheetGrid';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';
import StatCard from '../components/StatCard';
import {
  analyzeBooks,
  analyzeGrid,
  formatAmount,
  formatMoney,
  safeParseGrid,
  findCreditCol,
  findPaidCol,
} from '../utils/analytics';
import { parseAmount, detectCurrency } from '../utils/formula';

const LAST_UPDATED_COLUMN = 'Last Updated';
const ACTION_COLUMN = 'Action';

const EMPTY_GRID = {
  columns: [
    'S No.',
    'Date Physical',
    'Date',
    'Amount Received From',
    'Account Credit To',
    'Amount Credit',
    'Amount Paid To',
    'Paid Amount',
    'Remarks',
    LAST_UPDATED_COLUMN,
    ACTION_COLUMN,
  ],
  rows: Array.from({ length: 6 }, () => Array(11).fill('')),
  deleted: [],
};

const isMetaName = (name) => ['action', 'last updated'].includes((name || '').trim().toLowerCase());

function metaIndexes(columns) {
  return columns.reduce((acc, c, i) => (isMetaName(c) ? [...acc, i] : acc), []);
}

// Make sure the grid has an "Action" column and a deleted[] log.
function ensureMeta(grid) {
  const columns = [...(grid.columns || [])];
  let rows = (grid.rows || []).map((r) => [...r]);
  const hasAction = columns.some((c) => (c || '').trim().toLowerCase() === 'action');
  if (!hasAction) {
    columns.push(ACTION_COLUMN);
    rows = rows.map((r) => [...r, '']);
  }
  return { ...grid, columns, rows, deleted: grid.deleted || [] };
}

// Insert "Amount Received From" (after Consultant Names) and "Amount Paid To"
// (before Paid Amount) if a sheet doesn't already have them.
function ensureColumns(grid) {
  let columns = [...(grid.columns || [])];
  let rows = (grid.rows || []).map((r) => [...r]);
  const idxOf = (name) => columns.findIndex((c) => (c || '').trim().toLowerCase() === name);
  const has = (name) => idxOf(name) !== -1;

  const insert = (name, at) => {
    columns.splice(at, 0, name);
    rows = rows.map((r) => {
      const n = [...r];
      n.splice(at, 0, '');
      return n;
    });
  };

  if (!has('amount received from')) {
    const anchor = idxOf('consultant names');
    insert('Amount Received From', anchor === -1 ? columns.length : anchor + 1);
  }
  if (!has('amount paid to')) {
    const anchor = idxOf('paid amount');
    insert('Amount Paid To', anchor === -1 ? columns.length : anchor);
  }
  return { ...grid, columns, rows };
}

function parseGrid(gridData) {
  if (!gridData) return structuredClone(EMPTY_GRID);
  const g = safeParseGrid(gridData);
  return ensureColumns(ensureMeta(g.columns.length ? g : structuredClone(EMPTY_GRID)));
}

// Stamp the "Last Updated" column of every data row with the given name.
function stampLastUpdated(grid, username) {
  const idx = grid.columns.findIndex(
    (c) => (c || '').trim().toLowerCase() === LAST_UPDATED_COLUMN.toLowerCase()
  );
  if (idx === -1) return grid;
  const metas = metaIndexes(grid.columns);
  const rows = grid.rows.map((row) => {
    const hasData = row.some((cell, c) => !metas.includes(c) && String(cell ?? '').trim() !== '');
    if (!hasData) return row;
    const next = [...row];
    next[idx] = username;
    return next;
  });
  return { ...grid, rows };
}

// Stamp the "Action" column of imported data rows as "Imported by X".
function stampImported(grid, username) {
  const idx = grid.columns.findIndex((c) => (c || '').trim().toLowerCase() === 'action');
  if (idx === -1) return grid;
  const metas = metaIndexes(grid.columns);
  const rows = grid.rows.map((row) => {
    const hasData = row.some((cell, c) => !metas.includes(c) && String(cell ?? '').trim() !== '');
    if (!hasData) return row;
    const next = [...row];
    next[idx] = `Imported by ${username}`;
    return next;
  });
  return { ...grid, rows };
}

function paidPercent(paid, credit) {
  if (credit > 0) return Math.round(Math.min(paid / credit, 1) * 100);
  return paid > 0 ? 100 : 0;
}

/** Shows the paid-of-credit percentage, coloured by how much is collected. */
function PercentPill({ paid, credit }) {
  const pct = paidPercent(paid, credit);
  const tone =
    pct >= 50 ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700';
  return (
    <span
      className={`inline-flex items-center justify-center min-w-[3.25rem] text-xs font-bold rounded-full px-2.5 py-1 tabular-nums ${tone}`}
    >
      {pct}%
    </span>
  );
}

function OutstandingBadge({ balance }) {
  const settled = balance <= 0.0001;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2 py-0.5 ${
        settled ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      {settled ? '✓ Settled' : `● ${formatAmount(balance)}`}
    </span>
  );
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const fileInputRef = useRef(null);

  const [books, setBooks] = useState([]);
  const [view, setView] = useState('overview');
  const [activeId, setActiveId] = useState(null);
  const [activeName, setActiveName] = useState('');
  const [grid, setGrid] = useState(structuredClone(EMPTY_GRID));
  const [lastUpdatedBy, setLastUpdatedBy] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  // Bumped whenever the grid is loaded wholesale (open / import) so SheetGrid
  // re-mounts and its per-row "new vs existing" tracking resets.
  const [gridNonce, setGridNonce] = useState(0);
  // Access control for the open book.
  const [activeAccess, setActiveAccess] = useState('OWNER'); // ADMIN|OWNER|WRITE|VIEW
  const [activeOwnerEmail, setActiveOwnerEmail] = useState('');
  // Share dialog.
  const [showShare, setShowShare] = useState(false);
  const [accessList, setAccessList] = useState([]);
  const [accessLoading, setAccessLoading] = useState(false);

  const canWrite = ['ADMIN', 'OWNER', 'WRITE'].includes(activeAccess);
  const canManage = ['ADMIN', 'OWNER'].includes(activeAccess);

  const loadBooks = async () => {
    const list = await booksApi.list();
    setBooks(list);
    return list;
  };

  useEffect(() => {
    (async () => {
      try {
        await loadBooks();
      } catch {
        toast.error('Could not load your books.');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const analytics = useMemo(() => analyzeBooks(books), [books]);
  const activeStats = useMemo(() => analyzeGrid(grid), [grid]);

  const confirmDiscard = async () => {
    if (!dirty) return true;
    return confirm({
      title: 'Discard changes?',
      message: 'You have unsaved edits in this book that will be lost.',
      confirmLabel: 'Discard',
      tone: 'danger',
      icon: '⚠️',
    });
  };

  const goOverview = async () => {
    if (!(await confirmDiscard())) return;
    setView('overview');
    setActiveId(null);
    setDirty(false);
    setNavOpen(false);
  };

  const goRecords = async () => {
    if (!(await confirmDiscard())) return;
    setView('records');
    setActiveId(null);
    setDirty(false);
    setNavOpen(false);
  };

  const openBook = async (book, skipDiscard = false) => {
    if (book.id === activeId && view === 'book') {
      setNavOpen(false);
      return;
    }
    if (!skipDiscard && !(await confirmDiscard())) return;
    setActiveId(book.id);
    setActiveName(book.name);
    setGrid(parseGrid(book.gridData));
    setLastUpdatedBy(book.lastUpdatedBy || '');
    setActiveAccess(book.myAccess || 'VIEW');
    setActiveOwnerEmail(book.ownerEmail || '');
    setDirty(false);
    setView('book');
    setNavOpen(false);
    setGridNonce((n) => n + 1);
  };

  const openShare = async () => {
    if (!activeId) return;
    setShowShare(true);
    setAccessLoading(true);
    try {
      setAccessList(await booksApi.listAccess(activeId));
    } catch {
      toast.error('Could not load sharing.');
      setShowShare(false);
    } finally {
      setAccessLoading(false);
    }
  };

  const onSetAccess = async (targetUserId, level) => {
    try {
      await booksApi.setAccess(activeId, targetUserId, level);
      setAccessList((prev) =>
        prev.map((a) => (a.userId === targetUserId ? { ...a, accessLevel: level } : a))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update access.');
    }
  };

  const patchBook = (updated) => {
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
  };

  const onGridChange = (next) => {
    setGrid(next);
    setDirty(true);
  };

  const onSave = async () => {
    if (!activeId) return;
    const ok = await confirm({
      title: 'Save changes?',
      message: `Save your changes to "${activeName}"?`,
      confirmLabel: 'Save',
      icon: '💾',
    });
    if (!ok) return;
    const tid = toast.loading('Saving…');
    setSaving(true);
    try {
      const stamped = stampLastUpdated(grid, user?.email || '');
      const saved = await booksApi.update(
        activeId,
        activeName.trim() || 'Untitled',
        JSON.stringify(stamped)
      );
      setGrid(stamped);
      setLastUpdatedBy(saved.lastUpdatedBy || user?.email || '');
      setDirty(false);
      patchBook(saved);
      toast.update(tid, { type: 'success', message: 'Changes saved' });
    } catch {
      toast.dismiss(tid);
      toast.error('Save failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const onCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await booksApi.create(name, null);
      setShowNew(false);
      setNewName('');
      setBooks((prev) => [...prev, created]);
      await openBook(created, true);
      toast.success(`Book "${created.name}" created`);
    } catch {
      toast.error('Could not create the book.');
    }
  };

  const onDelete = async () => {
    if (!activeId) return;
    const ok = await confirm({
      title: 'Delete this book?',
      message: `"${activeName}" will be permanently removed. This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      icon: '🗑️',
    });
    if (!ok) return;
    try {
      await booksApi.remove(activeId);
      setBooks((prev) => prev.filter((b) => b.id !== activeId));
      setActiveId(null);
      setView('overview');
      setDirty(false);
      toast.success('Book deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete the book.');
    }
  };

  const onImportClick = () => fileInputRef.current?.click();

  const onImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeId) return;
    // Confirm before the import replaces (and saves) the sheet contents.
    const ok = await confirm({
      title: 'Save changes?',
      message: `Import "${file.name}" into "${activeName}"? This replaces the current sheet contents.`,
      confirmLabel: 'Yes, import',
      cancelLabel: 'No',
      icon: '📥',
    });
    if (!ok) return;
    const tid = toast.loading(`Importing ${file.name}…`);
    try {
      const updated = await booksApi.import(activeId, file);
      // Ensure an Action column and tag imported rows as "Imported by X".
      const stamped = stampImported(parseGrid(updated.gridData), user?.email || '');
      const saved = await booksApi.update(
        activeId,
        activeName.trim() || 'Untitled',
        JSON.stringify(stamped)
      );
      setGrid(stamped);
      setLastUpdatedBy(saved.lastUpdatedBy || user?.email || '');
      setDirty(false);
      patchBook(saved);
      setGridNonce((n) => n + 1);
      toast.update(tid, { type: 'success', message: 'File imported' });
    } catch (err) {
      toast.dismiss(tid);
      toast.error(err.response?.data?.message || 'Import failed. Check the file format.');
    }
  };

  const onExport = async (format) => {
    setShowExportMenu(false);
    if (!activeId) return;
    const tid = toast.loading('Preparing download…');
    try {
      const blob = await booksApi.export(activeId, format);
      const ext = format === 'xls' ? 'xls' : format === 'csv' ? 'csv' : 'xlsx';
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(activeName || 'book').replace(/[^a-zA-Z0-9-_ ]/g, '_')}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.update(tid, { type: 'success', message: `Exported as ${ext.toUpperCase()}` });
    } catch {
      toast.dismiss(tid);
      toast.error('Export failed.');
    }
  };

  const onLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: '◳', active: view === 'overview', onClick: goOverview },
    { key: 'records', label: 'All Records', icon: '▦', active: view === 'records', onClick: goRecords },
    ...(user?.role === 'ADMIN'
      ? [
          { key: 'users', label: 'Users', icon: '◴', onClick: () => navigate('/users') },
          { key: 'audit', label: 'Audit Logs', icon: '◵', onClick: () => navigate('/audit') },
        ]
      : []),
  ];

  return (
    <div className="min-h-full flex flex-col">
      <AppHeader user={user} onLogout={onLogout} nav={navItems} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {loading ? (
          <div className="grid place-items-center py-24 text-slate-400">Loading…</div>
        ) : view === 'overview' ? (
          <OverviewView
            analytics={analytics}
            onOpen={(id) => {
              const b = books.find((x) => x.id === id);
              if (b) openBook(b);
            }}
            onNew={() => setShowNew(true)}
          />
        ) : view === 'records' ? (
          <RecordsView
            books={books}
            onOpenBook={(id) => {
              const b = books.find((x) => x.id === id);
              if (b) openBook(b);
            }}
          />
        ) : (
          <div className="space-y-5 animate-fadeUp">
            {/* Book toolbar */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button onClick={goOverview} className="btn btn-ghost px-3 py-1.5 text-sm">
                ← Books
              </button>
              <input
                value={activeName}
                onChange={(e) => {
                  setActiveName(e.target.value);
                  setDirty(true);
                }}
                readOnly={!canWrite}
                className="text-xl font-extrabold text-ink-900 bg-transparent border-b-2 border-transparent focus:border-slate-300 focus:outline-none px-1 min-w-[9rem]"
              />
              {!canWrite && (
                <span className="text-xs font-semibold bg-amber-50 text-amber-700 rounded-full px-2.5 py-1">
                  👁 View only
                </span>
              )}
              {activeOwnerEmail && activeAccess !== 'OWNER' && (
                <span className="hidden md:inline text-xs text-slate-500 bg-slate-100 rounded-full px-3 py-1">
                  Owner <span className="font-semibold text-slate-700">{activeOwnerEmail}</span>
                </span>
              )}
              {lastUpdatedBy && (
                <span className="hidden lg:inline text-xs text-slate-500 bg-slate-100 rounded-full px-3 py-1">
                  Last by <span className="font-semibold text-slate-700">{lastUpdatedBy}</span>
                </span>
              )}
              <div className="ml-auto flex flex-wrap gap-2">
                {canManage && (
                  <button onClick={openShare} className="btn btn-ghost px-3 py-1.5 text-sm">
                    👥 Share
                  </button>
                )}
                {canWrite && (
                  <button onClick={onImportClick} className="btn btn-ghost px-3 py-1.5 text-sm">
                    ⬆ Import
                  </button>
                )}
                <div className="relative">
                  <button
                    onClick={() => setShowExportMenu((s) => !s)}
                    className="btn btn-ghost px-3 py-1.5 text-sm"
                  >
                    ⬇ Export ▾
                  </button>
                  {showExportMenu && (
                    <>
                      <div className="fixed inset-0 z-20" onClick={() => setShowExportMenu(false)} />
                      <div className="absolute right-0 mt-1 w-52 bg-white border border-slate-200 rounded-xl shadow-soft z-30 py-1 animate-scaleIn origin-top-right">
                        <p className="px-3 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wide">
                          Download as
                        </p>
                        <button onClick={() => onExport('xlsx')} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">
                          📊 Excel (.xlsx)
                        </button>
                        <button onClick={() => onExport('xls')} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">
                          📄 Excel 97–2003 (.xls)
                        </button>
                        <button onClick={() => onExport('csv')} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">
                          🗒️ CSV (.csv)
                        </button>
                      </div>
                    </>
                  )}
                </div>
                {canManage && (
                  <button onClick={onDelete} className="btn btn-danger px-3 py-1.5 text-sm">
                    Delete
                  </button>
                )}
                {canWrite && (
                  <button
                    onClick={onSave}
                    disabled={saving || !dirty}
                    className="btn btn-primary px-4 py-1.5 text-sm"
                  >
                    {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xls,.xlsx,.csv"
                onChange={onImportFile}
                className="hidden"
              />
            </div>

            <BookDetailView
              stats={activeStats}
              grid={grid}
              onGridChange={onGridChange}
              currentUser={user?.email}
              gridKey={gridNonce}
              readOnly={!canWrite}
            />
          </div>
        )}
      </main>

      <Footer />

      {/* New book modal */}
      {showNew && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] grid place-items-start justify-center pt-[14vh] z-[70] p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-soft border border-slate-200 w-full max-w-sm p-6 animate-scaleIn">
            <h3 className="text-lg font-bold text-slate-900">New book</h3>
            <p className="text-sm text-slate-500 mt-1">Give your new sheet a name.</p>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onCreate()}
              placeholder="e.g. October Invoices"
              className="input mt-4"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowNew(false);
                  setNewName('');
                }}
                className="btn btn-ghost px-4 py-2"
              >
                Cancel
              </button>
              <button onClick={onCreate} disabled={!newName.trim()} className="btn btn-primary px-4 py-2">
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share modal */}
      {showShare && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] grid place-items-start justify-center pt-[12vh] z-[70] p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-soft border border-slate-200 w-full max-w-md p-6 animate-scaleIn">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-ink-900 truncate">Share “{activeName}”</h3>
                <p className="text-sm text-slate-500 mt-0.5">Choose who can view or edit this book.</p>
              </div>
              <button
                onClick={() => setShowShare(false)}
                className="text-slate-400 hover:text-slate-700 text-2xl leading-none"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="mt-4 max-h-[52vh] overflow-auto -mx-1 px-1 space-y-2">
              {accessLoading ? (
                <p className="text-sm text-slate-400 py-6 text-center">Loading…</p>
              ) : (
                accessList.map((a) => (
                  <div
                    key={a.userId}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 grid place-items-center font-bold text-xs shrink-0">
                      {(a.email || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800 truncate">{a.email}</p>
                      <p className="text-[11px] text-slate-400">{a.role}</p>
                    </div>
                    {a.accessLevel === 'OWNER' ? (
                      <span className="text-xs font-semibold text-slate-500 bg-slate-100 rounded-full px-2.5 py-1">
                        Owner
                      </span>
                    ) : a.role === 'ADMIN' ? (
                      <span className="text-xs font-semibold text-brand-700 bg-brand-50 rounded-full px-2.5 py-1">
                        Admin · full
                      </span>
                    ) : (
                      <select
                        value={a.accessLevel}
                        onChange={(e) => onSetAccess(a.userId, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white text-sm px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        <option value="NONE">No access</option>
                        <option value="VIEW">View</option>
                        <option value="WRITE">Edit</option>
                      </select>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button onClick={() => setShowShare(false)} className="btn btn-primary px-4 py-2 text-sm">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewView({ analytics, onOpen, onNew }) {
  const { totals, perBook, currency } = analytics;
  const [bookQuery, setBookQuery] = useState('');
  const bq = bookQuery.trim().toLowerCase();
  const shownBooks = bq
    ? perBook.filter(
        (b) =>
          (b.name || '').toLowerCase().includes(bq) ||
          (b.ownerEmail || '').toLowerCase().includes(bq) ||
          (b.lastUpdatedBy || '').toLowerCase().includes(bq)
      )
    : perBook;

  return (
    <div className="space-y-7 animate-fadeUp">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">Dashboard</h1>
          <p className="text-sm text-slate-400 mt-0.5">Analytics across all books</p>
        </div>
        <button onClick={onNew} className="btn btn-primary px-4 py-2 text-sm">
          + New book
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard label="Books" value={totals.books} icon="📚" accent="brand" />
        <StatCard label="Records" value={formatAmount(totals.records)} icon="🧾" accent="slate" />
        <StatCard label="Total Credit" value={formatMoney(totals.credit, currency)} icon="＋" accent="brand" />
        <StatCard label="Total Paid" value={formatMoney(totals.paid, currency)} icon="✓" accent="green" />
        <StatCard
          label="In Hand"
          value={formatMoney(totals.balance, currency)}
          icon="●"
          accent={totals.balance > 0.0001 ? 'amber' : 'green'}
        />
      </div>

      {/* Book cards */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <h2 className="font-bold text-ink-900">Your books</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
              <input
                value={bookQuery}
                onChange={(e) => setBookQuery(e.target.value)}
                placeholder="Search books or owner…"
                className="input pl-9 py-1.5 text-sm w-56 max-w-full"
              />
            </div>
            <span className="text-xs text-slate-400 whitespace-nowrap">
              {bq ? `${shownBooks.length} of ${perBook.length}` : `${perBook.length} total`}
            </span>
          </div>
        </div>

        {perBook.length === 0 ? (
          <button
            onClick={onNew}
            className="w-full rounded-2xl border-2 border-dashed border-slate-200 hover:border-slate-300 hover:bg-white py-16 grid place-items-center text-slate-400 hover:text-slate-600 transition-base"
          >
            <div className="text-center">
              <div className="text-4xl">＋</div>
              <p className="mt-2 font-semibold">Create your first book</p>
            </div>
          </button>
        ) : (
          <>
            {shownBooks.length === 0 && (
              <p className="text-sm text-slate-400 mb-3">No books match “{bookQuery}”.</p>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shownBooks.map((b) => (
              <button
                key={b.id}
                onClick={() => onOpen(b.id)}
                className="card card-hover p-5 text-left group transition-base"
              >
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-ink-900 text-white grid place-items-center text-lg transition-transform group-hover:scale-105">
                    📘
                  </div>
                  <PercentPill paid={b.paid} credit={b.credit} />
                </div>
                <h3 className="mt-4 font-extrabold text-ink-900 truncate">{b.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {b.records} record{b.records === 1 ? '' : 's'}
                  {b.ownerEmail ? ` · ${b.ownerEmail}` : ''}
                </p>
                {b.myAccess && b.myAccess !== 'OWNER' && (
                  <span
                    className={`inline-block mt-2 text-[10px] font-semibold rounded-full px-2 py-0.5 ${
                      b.myAccess === 'VIEW'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    {b.myAccess === 'VIEW'
                      ? '👁 View only'
                      : b.myAccess === 'WRITE'
                        ? '✎ Can edit'
                        : 'Admin'}
                  </span>
                )}

                {/* Who has access */}
                <div className="mt-3 flex items-center">
                  <span className="text-[10px] uppercase tracking-wide text-slate-400 font-bold mr-2">
                    Access
                  </span>
                  <div className="flex items-center">
                    <span
                      title={`Owner · ${b.ownerEmail || ''}`}
                      className="w-6 h-6 rounded-full bg-ink-900 text-white grid place-items-center text-[10px] font-bold ring-2 ring-white"
                    >
                      {(b.ownerEmail || '?').charAt(0).toUpperCase()}
                    </span>
                    {(b.sharedWith || []).slice(0, 4).map((s) => (
                      <span
                        key={s.userId}
                        title={`${s.email} · ${s.accessLevel === 'WRITE' ? 'Edit' : 'View'}`}
                        className={`w-6 h-6 -ml-2 rounded-full grid place-items-center text-[10px] font-bold ring-2 ring-white ${
                          s.accessLevel === 'WRITE'
                            ? 'bg-brand-100 text-brand-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {(s.email || '?').charAt(0).toUpperCase()}
                      </span>
                    ))}
                  </div>
                  {b.sharedWith && b.sharedWith.length > 4 && (
                    <span className="text-[11px] text-slate-400 ml-2">
                      +{b.sharedWith.length - 4}
                    </span>
                  )}
                  {(!b.sharedWith || b.sharedWith.length === 0) && (
                    <span className="text-[11px] text-slate-400 ml-2">Private</span>
                  )}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Credit</p>
                    <p className="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                      {formatMoney(b.credit, b.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Paid</p>
                    <p className="text-sm font-bold text-slate-800 tabular-nums mt-0.5">
                      {formatMoney(b.paid, b.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">In Hand</p>
                    <p
                      className={`text-sm font-bold tabular-nums mt-0.5 ${
                        b.balance > 0.0001 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                    >
                      {formatMoney(b.balance, b.currency)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
            <button
              onClick={onNew}
              className="rounded-2xl border-2 border-dashed border-slate-200 hover:border-slate-300 hover:bg-white grid place-items-center text-slate-400 hover:text-slate-600 min-h-[13rem] transition-base group"
            >
              <div className="text-center">
                <div className="text-3xl transition-transform group-hover:scale-110">＋</div>
                <p className="mt-1 font-semibold text-sm">New book</p>
              </div>
            </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function BookDetailView({ stats, grid, onGridChange, currentUser, gridKey, readOnly }) {
  return (
    <div className="space-y-5 animate-fadeUp">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Records" value={formatAmount(stats.records)} icon="🧾" accent="slate" />
        <StatCard label="Amount Credit" value={formatMoney(stats.credit, stats.currency)} icon="＋" accent="brand" />
        <StatCard label="Paid Amount" value={formatMoney(stats.paid, stats.currency)} icon="✓" accent="green" />
        <StatCard
          label="In Hand"
          value={formatMoney(stats.balance, stats.currency)}
          icon="●"
          accent={stats.balance > 0.0001 ? 'amber' : 'green'}
        />
      </div>
      <SheetGrid
        key={gridKey}
        grid={grid}
        onChange={onGridChange}
        currentUser={currentUser}
        readOnly={readOnly}
      />
    </div>
  );
}

// --- Centralized "All Records" view ---------------------------------------

const RECORD_COLUMNS = [
  { key: 'book', label: 'Book' },
  { key: 'date', label: 'Date' },
  { key: 'person', label: 'Consultant' },
  { key: 'receivedFrom', label: 'Received From' },
  { key: 'credit', label: 'Amount Credit', numeric: true },
  { key: 'paidTo', label: 'Paid To' },
  { key: 'paid', label: 'Paid Amount', numeric: true },
  { key: 'inHand', label: 'In Hand', numeric: true },
  { key: 'remarks', label: 'Remarks' },
];

const toNumber = (v) => {
  const n = parseAmount(v);
  return Number.isNaN(n) ? 0 : n;
};

function recordColIndexes(columns) {
  const lc = (s) => (s || '').trim().toLowerCase();
  const find = (pred) => columns.findIndex((c) => pred(lc(c)));
  let date = columns.findIndex((c) => lc(c) === 'date');
  if (date === -1) date = find((n) => n.includes('date'));
  return {
    person: find((n) => n.includes('consultant')),
    date,
    receivedFrom: find((n) => n.includes('received')),
    credit: findCreditCol(columns),
    paidTo: find((n) => n.includes('paid to')),
    paid: findPaidCol(columns),
    remarks: find((n) => n.includes('remark')),
  };
}

function RecordsView({ books, onOpenBook }) {
  const [search, setSearch] = useState('');
  const [colFilters, setColFilters] = useState({});

  const currency = useMemo(() => {
    for (const b of books) {
      const grid = safeParseGrid(b.gridData);
      const cols = grid.columns || [];
      const ix = recordColIndexes(cols);
      for (const row of grid.rows || []) {
        const c = detectCurrency(row[ix.credit]) || detectCurrency(row[ix.paid]);
        if (c) return c;
      }
    }
    return '';
  }, [books]);

  const records = useMemo(() => {
    const out = [];
    for (const b of books) {
      const grid = safeParseGrid(b.gridData);
      const cols = grid.columns || [];
      const ix = recordColIndexes(cols);
      (grid.rows || []).forEach((row, ri) => {
        const hasData = row.some(
          (cell, i) => !isMetaName(cols[i]) && String(cell ?? '').trim() !== ''
        );
        if (!hasData) return;
        const get = (i) => (i >= 0 ? String(row[i] ?? '') : '');
        const credit = ix.credit >= 0 ? toNumber(row[ix.credit]) : 0;
        const paid = ix.paid >= 0 ? toNumber(row[ix.paid]) : 0;
        out.push({
          id: `${b.id}-${ri}`,
          bookId: b.id,
          book: b.name,
          date: get(ix.date),
          person: get(ix.person),
          receivedFrom: get(ix.receivedFrom),
          credit,
          paidTo: get(ix.paidTo),
          paid,
          inHand: credit - paid,
          remarks: get(ix.remarks),
        });
      });
    }
    return out;
  }, [books]);

  const matchVal = (value, f, numeric) => {
    const needle = String(f).trim();
    if (!needle) return true;
    if (numeric) {
      const m = needle.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
      if (m) {
        const t = parseFloat(m[2]);
        const n = Number(value);
        if (m[1] === '>') return n > t;
        if (m[1] === '<') return n < t;
        if (m[1] === '>=') return n >= t;
        if (m[1] === '<=') return n <= t;
        return n === t;
      }
    }
    return String(value).toLowerCase().includes(needle.toLowerCase());
  };

  const s = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (s) {
        const hay = `${r.book} ${r.date} ${r.person} ${r.receivedFrom} ${r.paidTo} ${r.remarks} ${r.credit} ${r.paid}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      for (const col of RECORD_COLUMNS) {
        const f = colFilters[col.key];
        if (f && f.trim() && !matchVal(r[col.key], f, col.numeric)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, s, colFilters]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (a, r) => ({ credit: a.credit + r.credit, paid: a.paid + r.paid, inHand: a.inHand + r.inHand }),
        { credit: 0, paid: 0, inHand: 0 }
      ),
    [filtered]
  );

  const activeCount =
    Object.values(colFilters).filter((v) => String(v).trim()).length + (s ? 1 : 0);

  return (
    <div className="space-y-5 animate-fadeUp">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">All Records</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Every record across all your books — filter by person, date, credit, paid, etc. in one place.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Records" value={formatAmount(filtered.length)} icon="🧾" accent="slate" />
        <StatCard label="Total Credit" value={formatMoney(totals.credit, currency)} icon="＋" accent="brand" />
        <StatCard label="Total Paid" value={formatMoney(totals.paid, currency)} icon="✓" accent="green" />
        <StatCard
          label="In Hand"
          value={formatMoney(totals.inHand, currency)}
          icon="●"
          accent={totals.inHand > 0.0001 ? 'amber' : 'green'}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[12rem] max-w-xs">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all records…"
            className="input pl-9 py-2 text-sm"
          />
        </div>
        {activeCount > 0 && (
          <>
            <span className="text-xs text-slate-400">
              {filtered.length} of {records.length} records
            </span>
            <button
              onClick={() => {
                setSearch('');
                setColFilters({});
              }}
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
            <tr className="bg-slate-50 text-slate-500">
              {RECORD_COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className={`border-b border-slate-200 px-4 py-2 font-medium whitespace-nowrap ${
                    col.numeric ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
            <tr className="bg-slate-100">
              {RECORD_COLUMNS.map((col) => (
                <th key={col.key} className="border-b border-slate-200 px-2 py-1">
                  <input
                    value={colFilters[col.key] || ''}
                    onChange={(e) =>
                      setColFilters((prev) => ({ ...prev, [col.key]: e.target.value }))
                    }
                    placeholder={col.numeric ? '>1000…' : 'Filter…'}
                    className="w-full text-xs font-normal rounded border border-slate-200 bg-white px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-brand-400 min-w-[5rem]"
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={RECORD_COLUMNS.length}
                  className="px-4 py-10 text-center text-slate-400"
                >
                  No records match the filters.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 hover:bg-brand-50/30 transition-colors">
                <td className="px-4 py-2 whitespace-nowrap">
                  <button
                    onClick={() => onOpenBook(r.bookId)}
                    className="text-brand-700 font-medium hover:underline"
                  >
                    📘 {r.book}
                  </button>
                </td>
                <td className="px-4 py-2 text-slate-600 whitespace-nowrap">{r.date}</td>
                <td className="px-4 py-2 text-slate-800">{r.person}</td>
                <td className="px-4 py-2 text-slate-600">{r.receivedFrom}</td>
                <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                  {r.credit ? formatMoney(r.credit, currency) : ''}
                </td>
                <td className="px-4 py-2 text-slate-600">{r.paidTo}</td>
                <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                  {r.paid ? formatMoney(r.paid, currency) : ''}
                </td>
                <td
                  className={`px-4 py-2 text-right tabular-nums font-medium ${
                    r.inHand > 0.0001 ? 'text-amber-600' : 'text-slate-500'
                  }`}
                >
                  {formatMoney(r.inHand, currency)}
                </td>
                <td className="px-4 py-2 text-slate-500">{r.remarks}</td>
              </tr>
            ))}
            {filtered.length > 0 && (
              <tr className="bg-brand-50 font-bold text-brand-800">
                <td className="px-4 py-2" colSpan={4}>
                  Totals ({filtered.length})
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(totals.credit, currency)}</td>
                <td className="px-4 py-2" />
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(totals.paid, currency)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatMoney(totals.inHand, currency)}</td>
                <td className="px-4 py-2" />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
