import { useState } from 'react';

/**
 * Top navigation bar (replaces the old left sidebar). Shows the brand, a
 * horizontal nav, and the user menu. Collapses to a dropdown on mobile.
 *
 * nav: [{ key, label, icon, active, onClick }]
 */
export default function AppHeader({ user, onLogout, nav = [] }) {
  const [open, setOpen] = useState(false);

  const NavButton = ({ item, block }) => (
    <button
      onClick={() => {
        setOpen(false);
        item.onClick?.();
      }}
      className={`${block ? 'w-full' : ''} px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-base ${
        item.active
          ? 'bg-slate-100 text-ink-900'
          : 'text-slate-500 hover:text-ink-900 hover:bg-slate-50'
      }`}
    >
      <span className="text-base">{item.icon}</span>
      {item.label}
    </button>
  );

  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        {/* Clicking the brand reloads the whole app from the home page. */}
        <a href="/" className="flex items-center gap-2.5 group shrink-0" title="Reload PaySync">
          <div className="w-9 h-9 rounded-xl bg-ink-900 text-white grid place-items-center font-extrabold transition-transform group-hover:scale-105">
            P
          </div>
          <span className="font-extrabold text-ink-900 text-lg tracking-tight hidden sm:block">
            PaySync
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-1 ml-3">
          {nav.map((item) => (
            <NavButton key={item.key} item={item} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-2.5 pl-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white grid place-items-center font-bold text-xs">
              {(user?.email || '?').charAt(0).toUpperCase()}
            </div>
            <div className="leading-tight hidden lg:block">
              <p className="text-sm font-semibold text-slate-800 truncate max-w-[12rem]">{user?.email}</p>
              <p className="text-[11px] text-slate-400 -mt-0.5">{user?.role}</p>
            </div>
          </div>
          <button onClick={onLogout} className="hidden md:inline-flex btn btn-ghost px-3 py-1.5 text-sm">
            Logout
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            className="md:hidden w-9 h-9 rounded-lg grid place-items-center text-slate-600 hover:bg-slate-100 text-lg"
            aria-label="Menu"
          >
            ☰
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div className="md:hidden border-t border-slate-200/80 bg-white px-4 py-3 space-y-1 animate-fadeIn">
          {nav.map((item) => (
            <NavButton key={item.key} item={item} block />
          ))}
          <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-sm text-slate-500 px-1 truncate">
              {user?.email} · {user?.role}
            </span>
            <button onClick={onLogout} className="btn btn-ghost px-3 py-1.5 text-sm">
              Logout
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
