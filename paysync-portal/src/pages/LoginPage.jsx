import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-full relative flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      {/* Decorative background */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(38rem 24rem at 50% -8%, rgba(37,99,235,0.10), transparent 60%), radial-gradient(30rem 20rem at 50% 120%, rgba(14,165,233,0.08), transparent 55%)',
        }}
      />

      {/* Brand */}
      <Link to="/" className="flex items-center gap-2.5 mb-6">
        <div className="w-10 h-10 rounded-xl bg-ink-900 text-white grid place-items-center font-extrabold">
          P
        </div>
        <span className="text-xl font-extrabold tracking-tight text-ink-900">PaySync</span>
      </Link>

      {/* Card */}
      <div className="w-full max-w-sm card p-7 sm:p-8 animate-fadeUp">
        <h1 className="text-2xl font-extrabold text-ink-900">Sign in</h1>
        <p className="mt-1 text-slate-500 text-sm">Welcome back — authorized users only.</p>

        {error && (
          <div className="mt-5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 animate-fadeIn">
            {error}
          </div>
        )}

        <form onSubmit={onLogin} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              className="input"
              placeholder="you@email.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="input"
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full py-2.5">
            {loading ? 'Signing in…' : 'Login'}
          </button>
        </form>
      </div>

      {/* Trust row */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
        <span>✓ Role-based access</span>
        <span>✓ Full audit trail</span>
        <span>✓ Secure by design</span>
      </div>

      <Link to="/" className="mt-6 text-sm text-slate-400 hover:text-slate-600">
        ← Back to home
      </Link>

      <p className="mt-8 text-xs text-slate-400">© {new Date().getFullYear()} PaySync · Intellectt</p>
    </div>
  );
}
