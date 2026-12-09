/**
 * A single KPI stat tile. Values use the display font; the icon chip carries
 * the only accent color, keeping the rest in ink tokens.
 */
export default function StatCard({ label, value, hint, icon, accent = 'brand' }) {
  const accents = {
    brand: 'bg-brand-50 text-brand-600 ring-brand-100',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    green: 'bg-brand-50 text-brand-600 ring-brand-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  };
  return (
    <div className="card card-hover transition-base p-4 sm:p-5 group">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            {label}
          </p>
          <p className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900 font-display tabular-nums leading-tight break-words">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        {icon && (
          <div
            className={`shrink-0 w-11 h-11 rounded-xl grid place-items-center text-lg ring-1 transition-transform group-hover:scale-105 ${
              accents[accent] || accents.brand
            }`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
