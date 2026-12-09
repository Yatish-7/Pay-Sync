/** Shared app footer, spanning the full width below the sidebar + content. */
export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="px-6 py-3 text-center text-xs text-slate-400">
        <span>© {new Date().getFullYear()} PaySync · Intellectt</span>
      </div>
    </footer>
  );
}
