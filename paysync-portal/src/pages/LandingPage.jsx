import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const steps = [
  { n: '01', title: 'Upload or enter', body: 'Import XLS, XLSX or CSV files — or key figures in by hand into a live grid.' },
  { n: '02', title: 'Track in real time', body: 'SUM, plus/minus and collection % recalculate instantly across every book.' },
  { n: '03', title: 'Share & audit', body: 'Books are shared across the team, with every action recorded and exportable.' },
];

const miniBooks = [
  { name: 'October Invoices', pct: 82, credit: '1,24,500' },
  { name: 'Vendor Payments', pct: 64, credit: '86,200' },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const go = () => navigate(isAuthenticated ? '/dashboard' : '/login');

  return (
    <div className="min-h-full flex flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center">
          <a href="/" className="flex items-center gap-2.5" title="Reload PaySync">
            <div className="w-9 h-9 rounded-xl bg-ink-900 text-white grid place-items-center font-extrabold">
              P
            </div>
            <span className="text-lg font-extrabold tracking-tight text-ink-900">PaySync</span>
          </a>
          <nav className="hidden md:flex items-center gap-1 ml-8 text-sm">
            <a href="#features" className="px-3 py-2 rounded-lg text-slate-500 hover:text-ink-900 hover:bg-slate-50 font-medium">
              Features
            </a>
            <a href="#how" className="px-3 py-2 rounded-lg text-slate-500 hover:text-ink-900 hover:bg-slate-50 font-medium">
              How it works
            </a>
          </nav>
          <button onClick={go} className="btn btn-primary px-5 py-2 text-sm ml-auto">
            {isAuthenticated ? 'Open Dashboard' : 'Login'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero — split */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-fadeUp">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-600 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
              Portal for Unified Synchronization of Invoices
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-ink-900 leading-[1.05]">
              Payment sheets,
              <br />
              <span className="text-brand-600">synced for your team.</span>
            </h1>
            <p className="mt-5 text-lg text-slate-600 max-w-md">
              Upload spreadsheets, enter figures by hand, and organise them into shared books —
              with live totals, collection analytics and a full audit trail.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={go} className="btn btn-primary px-6 py-3">
                Get started →
              </button>
              <a href="#features" className="btn btn-ghost px-6 py-3">
                See features
              </a>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
              <span>✓ Role-based access</span>
              <span>✓ Multi-format import</span>
              <span>✓ Audit log</span>
            </div>
          </div>

          {/* Product preview mirroring the dashboard */}
          <div className="relative animate-scaleIn">
            <div
              className="absolute -inset-6 -z-10 rounded-[2.5rem] blur-3xl opacity-50"
              style={{ background: 'radial-gradient(28rem 20rem at 70% 20%, rgba(37,99,235,0.18), transparent 60%)' }}
            />
            <div className="card p-4 shadow-soft">
              <div className="flex items-center gap-1.5 px-1 pb-3 border-b border-slate-100">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                <span className="ml-2 text-xs text-slate-400">PaySync · Dashboard</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                {[
                  ['Credit', '2,10,700'],
                  ['Collected', '74%'],
                  ['Due', '54,300'],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-xl border border-slate-200/70 p-2.5">
                    <p className="text-[9px] uppercase tracking-wide text-slate-400 font-bold">{l}</p>
                    <p className="mt-0.5 text-base font-extrabold text-ink-900">{v}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-2.5">
                {miniBooks.map((b) => (
                  <div key={b.name} className="rounded-xl border border-slate-200/70 p-3">
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-lg bg-ink-900 text-white grid place-items-center text-sm">📘</div>
                      <span className="text-[11px] font-bold text-brand-700 bg-brand-50 rounded-full px-2 py-0.5">
                        {b.pct}%
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-ink-900 truncate">{b.name}</p>
                    <p className="text-[11px] text-slate-400">Credit {b.credit}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Bento features */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-xl">
            <h2 className="text-3xl font-extrabold text-ink-900">Built for accountable teams</h2>
            <p className="mt-2 text-slate-500">Everything you need to keep shared payment records in order.</p>
          </div>

          <div className="mt-8 grid md:grid-cols-6 gap-4">
            <div className="md:col-span-4 card card-hover p-7">
              <div className="w-11 h-11 rounded-xl bg-ink-900 text-white grid place-items-center text-xl">📤</div>
              <h3 className="mt-4 text-xl font-extrabold text-ink-900">Upload Excel & CSV, or type it in</h3>
              <p className="mt-2 text-slate-600 max-w-md">
                Bring in .xls, .xlsx and .csv files — columns and rows are read in automatically — or
                enter and edit figures directly in the live grid.
              </p>
            </div>
            <div className="md:col-span-2 card card-hover p-7">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 grid place-items-center text-xl">📚</div>
              <h3 className="mt-4 font-extrabold text-ink-900">Multiple books</h3>
              <p className="mt-2 text-sm text-slate-600">Organise invoices, payments, vendors and summaries into separate books.</p>
            </div>
            <div className="md:col-span-2 card card-hover p-7">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 grid place-items-center text-xl">🧮</div>
              <h3 className="mt-4 font-extrabold text-ink-900">Live totals & %</h3>
              <p className="mt-2 text-sm text-slate-600">SUM, plus/minus and collection percentages recalculate as you type.</p>
            </div>
            <div className="md:col-span-2 card card-hover p-7">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 grid place-items-center text-xl">👥</div>
              <h3 className="mt-4 font-extrabold text-ink-900">Shared workspace</h3>
              <p className="mt-2 text-sm text-slate-600">Everyone sees the same books; every row tracks who added or edited it.</p>
            </div>
            <div className="md:col-span-2 card card-hover p-7">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 grid place-items-center text-xl">🛡️</div>
              <h3 className="mt-4 font-extrabold text-ink-900">Full audit trail</h3>
              <p className="mt-2 text-sm text-slate-600">Admins see every action in the portal, searchable and timestamped.</p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-10">
            <h2 className="text-3xl font-extrabold text-ink-900">How it works</h2>
            <div className="mt-8 grid md:grid-cols-3 gap-8">
              {steps.map((s) => (
                <div key={s.n}>
                  <div className="text-sm font-extrabold text-brand-600">{s.n}</div>
                  <h3 className="mt-2 font-extrabold text-ink-900">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-3xl bg-ink-900 text-white px-6 sm:px-12 py-14 text-center relative overflow-hidden">
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(26rem 16rem at 50% -20%, rgba(37,99,235,0.4), transparent 60%)' }}
            />
            <div className="relative">
              <h2 className="text-3xl sm:text-4xl font-extrabold">Keep every sheet in sync.</h2>
              <p className="mt-3 text-slate-300 max-w-lg mx-auto">
                Sign in to upload spreadsheets, track collections and keep your whole team aligned.
              </p>
              <button onClick={go} className="btn mt-7 px-7 py-3 bg-white text-ink-900 hover:bg-slate-100">
                {isAuthenticated ? 'Open Dashboard' : 'Login to continue'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 py-6 text-sm text-slate-400 text-center">
          © {new Date().getFullYear()} PaySync · Intellectt
        </div>
      </footer>
    </div>
  );
}
