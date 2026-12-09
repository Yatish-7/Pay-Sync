import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { auditApi } from '../api/audit';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';
import StatCard from '../components/StatCard';

const ACTION_STYLES = {
  LOGIN: 'bg-brand-50 text-brand-700',
  SETUP: 'bg-accent-400/15 text-accent-600',
  USER_CREATE: 'bg-violet-50 text-violet-700',
  USER_ENABLE: 'bg-green-50 text-green-700',
  USER_DISABLE: 'bg-amber-50 text-amber-700',
  USER_DELETE: 'bg-red-50 text-red-700',
  BOOK_CREATE: 'bg-green-50 text-green-700',
  BOOK_UPDATE: 'bg-brand-50 text-brand-700',
  BOOK_IMPORT: 'bg-slate-100 text-slate-700',
  BOOK_EXPORT: 'bg-slate-100 text-slate-700',
  BOOK_DELETE: 'bg-red-50 text-red-700',
};

function actionStyle(action) {
  return ACTION_STYLES[action] || 'bg-slate-100 text-slate-600';
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export default function AuditLogsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [navOpen, setNavOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  const load = async (announce = false) => {
    try {
      const data = await auditApi.recent();
      setLogs(data);
      if (announce) toast.success('Audit log refreshed');
    } catch {
      toast.error('Could not load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        (l.username || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q)
    );
  }, [logs, query]);

  const stats = useMemo(() => {
    const users = new Set(logs.map((l) => l.username));
    const today = new Date().toDateString();
    const todayCount = logs.filter((l) => new Date(l.createdAt).toDateString() === today).length;
    return { total: logs.length, users: users.size, today: todayCount };
  }, [logs]);

  const onLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: '◳', onClick: () => navigate('/dashboard') },
    { key: 'users', label: 'Users', icon: '◴', onClick: () => navigate('/users') },
    { key: 'audit', label: 'Audit Logs', icon: '◵', active: true },
  ];

  return (
    <div className="min-h-full flex flex-col">
      <AppHeader user={user} onLogout={onLogout} nav={navItems} />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-ink-900">Audit Logs</h1>
            <p className="text-sm text-slate-400 mt-0.5">Every action performed in the portal</p>
          </div>
          <button onClick={() => load(true)} className="btn btn-ghost px-3 py-2 text-sm">
            ↻ Refresh
          </button>
        </div>

        <div className="space-y-6 animate-fadeUp">
              <div className="grid grid-cols-3 gap-4">
                <StatCard label="Total Actions" value={stats.total} icon="📜" accent="brand" />
                <StatCard label="Active Users" value={stats.users} icon="👤" accent="slate" />
                <StatCard label="Today" value={stats.today} icon="⏱️" accent="green" />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-soft">
                <div className="px-5 py-3 border-b border-slate-200 flex items-center gap-3">
                  <h2 className="font-bold text-slate-900">Activity</h2>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search user, action or details…"
                    className="ml-auto w-64 max-w-[55%] rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                {loading ? (
                  <p className="p-5 text-slate-400">Loading…</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="text-left font-medium px-5 py-2 whitespace-nowrap">When</th>
                          <th className="text-left font-medium px-5 py-2">User</th>
                          <th className="text-left font-medium px-5 py-2">Action</th>
                          <th className="text-left font-medium px-5 py-2">Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((l) => (
                          <tr key={l.id} className="border-t border-slate-100 hover:bg-slate-50 transition-base">
                            <td className="px-5 py-2.5 text-slate-500 whitespace-nowrap">
                              {formatTime(l.createdAt)}
                            </td>
                            <td className="px-5 py-2.5 font-medium text-slate-800">{l.username}</td>
                            <td className="px-5 py-2.5">
                              <span
                                className={`text-xs font-semibold rounded-full px-2 py-0.5 ${actionStyle(
                                  l.action
                                )}`}
                              >
                                {l.action}
                              </span>
                            </td>
                            <td className="px-5 py-2.5 text-slate-600">{l.details}</td>
                          </tr>
                        ))}
                        {filtered.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                              {logs.length === 0 ? 'No activity recorded yet.' : 'No matching entries.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
      </main>

      <Footer />
    </div>
  );
}
