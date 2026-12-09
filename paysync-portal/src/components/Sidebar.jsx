import { Link } from 'react-router-dom';

/**
 * Clean, light side navigation. Static column on desktop (lg+); on mobile it
 * becomes a slide-in drawer controlled by `open` / `onClose`.
 */
export default function Sidebar({ user, onLogout, open = false, onClose, children }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-sm lg:hidden animate-fadeIn"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 flex flex-col
          bg-white/90 backdrop-blur-xl border-r border-slate-200/80
          transition-transform duration-300 ease-out lg:translate-x-0
          ${open ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200/70">
          <Link to="/dashboard" className="flex items-center gap-2.5 group" onClick={onClose}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white grid place-items-center font-extrabold shadow-lg shadow-brand-500/25 transition-transform group-hover:scale-105">
              P
            </div>
            <span className="font-extrabold text-slate-900 text-lg font-display tracking-tight">
              PaySync
            </span>
          </Link>
          <button
            onClick={onClose}
            className="ml-auto lg:hidden w-8 h-8 rounded-lg grid place-items-center text-slate-400 hover:bg-slate-100"
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        {/* Page-specific navigation */}
        <div className="flex-1 overflow-auto p-3">{children}</div>

        {/* User + logout */}
        <div className="p-3 border-t border-slate-200/70">
          <div className="flex items-center gap-2.5 px-1.5 mb-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-white grid place-items-center font-bold text-sm shadow-sm">
              {(user?.username || '?').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate">{user?.username}</p>
              <p className="text-xs text-slate-400">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="press w-full text-sm px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 font-medium text-slate-600 flex items-center justify-center gap-2"
          >
            <span>⏻</span> Logout
          </button>
        </div>
      </aside>
    </>
  );
}

/** A single nav item used inside the light sidebar. */
export function NavItem({ icon, label, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      className={`group relative w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-base ${
        active
          ? 'bg-brand-50 text-brand-700'
          : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
      }`}
    >
      {active && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-brand-500" />
      )}
      <span
        className={`text-base w-5 text-center transition-transform group-hover:scale-110 ${
          active ? 'opacity-100' : 'opacity-80'
        }`}
      >
        {icon}
      </span>
      <span className="truncate flex-1">{label}</span>
      {badge != null && (
        <span
          className={`text-xs rounded-full px-2 py-0.5 font-semibold ${
            active ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
