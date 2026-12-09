import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { usersApi } from '../api/users';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';
import StatCard from '../components/StatCard';

export default function UsersPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [navOpen, setNavOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', role: 'USER' });

  const load = async () => {
    try {
      setUsers(await usersApi.list());
    } catch {
      toast.error('Could not load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(
    () => ({
      total: users.length,
      admins: users.filter((u) => u.role === 'ADMIN').length,
      active: users.filter((u) => u.enabled).length,
    }),
    [users]
  );

  const onCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await usersApi.create(form.email.trim(), form.password, form.role);
      setForm({ email: '', password: '', role: 'USER' });
      setShowForm(false);
      await load();
      toast.success(`User "${created.email}" added`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create the user.');
    } finally {
      setSaving(false);
    }
  };

  const onToggle = async (u) => {
    try {
      await usersApi.setEnabled(u.id, !u.enabled);
      await load();
      toast.success(`${u.email} ${u.enabled ? 'disabled' : 'enabled'}`);
    } catch {
      toast.error('Could not update the user.');
    }
  };

  const onDelete = async (u) => {
    const ok = await confirm({
      title: `Delete "${u.email}"?`,
      message: 'This user will lose access permanently. This cannot be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
      icon: '🗑️',
    });
    if (!ok) return;
    try {
      await usersApi.remove(u.id);
      await load();
      toast.success('User deleted');
    } catch {
      toast.error('Could not delete the user.');
    }
  };

  const onLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const navItems = [
    { key: 'overview', label: 'Overview', icon: '◳', onClick: () => navigate('/dashboard') },
    { key: 'users', label: 'Users', icon: '◴', active: true },
    { key: 'audit', label: 'Audit Logs', icon: '◵', onClick: () => navigate('/audit') },
  ];

  return (
    <div className="min-h-full flex flex-col">
      <AppHeader user={user} onLogout={onLogout} nav={navItems} />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-ink-900">Users</h1>
            <p className="text-sm text-slate-400 mt-0.5">Manage who can access the portal</p>
          </div>
          <button onClick={() => setShowForm((s) => !s)} className="btn btn-primary px-4 py-2 text-sm">
            {showForm ? 'Close' : '+ Add user'}
          </button>
        </div>

        <div className="space-y-6 animate-fadeUp">
              <div className="grid grid-cols-3 gap-4">
                <StatCard label="Total Users" value={stats.total} icon="👥" accent="brand" />
                <StatCard label="Admins" value={stats.admins} icon="🛡️" accent="slate" />
                <StatCard label="Active" value={stats.active} icon="✓" accent="green" />
              </div>

              {showForm && (
                <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft animate-scaleIn origin-top">
                  <h2 className="font-bold text-slate-900">Add a user</h2>
                  <p className="text-sm text-slate-500 mt-0.5">Only users you create here can log in.</p>
                  <form onSubmit={onCreate} className="mt-4 grid sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      required
                      placeholder="Email"
                      className="rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required
                      minLength={6}
                      placeholder="Password (min 6 chars)"
                      className="rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="press px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700 hover:shadow-glow disabled:opacity-50"
                      >
                        {saving ? 'Adding…' : 'Add user'}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-soft">
                <div className="px-5 py-3 border-b border-slate-200">
                  <h2 className="font-bold text-slate-900">All users</h2>
                </div>
                {loading ? (
                  <p className="p-5 text-slate-400">Loading…</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="text-left font-medium px-5 py-2">Email</th>
                          <th className="text-left font-medium px-5 py-2">Role</th>
                          <th className="text-left font-medium px-5 py-2">Status</th>
                          <th className="text-right font-medium px-5 py-2">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => {
                          const isSelf = u.id === user?.userId;
                          return (
                            <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50 transition-base">
                              <td className="px-5 py-2.5 font-medium text-slate-800">
                                {u.email}
                                {isSelf && <span className="ml-2 text-xs text-slate-400">(you)</span>}
                              </td>
                              <td className="px-5 py-2.5">
                                <span
                                  className={`text-xs font-semibold rounded px-1.5 py-0.5 ${
                                    u.role === 'ADMIN'
                                      ? 'bg-brand-50 text-brand-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td className="px-5 py-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                    u.enabled ? 'text-green-600' : 'text-amber-600'
                                  }`}
                                >
                                  {u.enabled ? '✓ Enabled' : '● Disabled'}
                                </span>
                              </td>
                              <td className="px-5 py-2.5">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => onToggle(u)}
                                    disabled={isSelf}
                                    className="press text-xs px-2.5 py-1 rounded-md border border-slate-300 hover:bg-slate-50 disabled:opacity-40"
                                    title={isSelf ? "You can't change your own status" : ''}
                                  >
                                    {u.enabled ? 'Disable' : 'Enable'}
                                  </button>
                                  <button
                                    onClick={() => onDelete(u)}
                                    disabled={isSelf}
                                    className="press text-xs px-2.5 py-1 rounded-md border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                                    title={isSelf ? "You can't delete yourself" : ''}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {users.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-5 py-6 text-center text-slate-400">
                              No users yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
