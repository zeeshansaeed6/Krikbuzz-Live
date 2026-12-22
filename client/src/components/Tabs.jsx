const icon = (d) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

export const TABS = [
  { id: 'live', label: 'Live', icon: icon(<><circle cx="12" cy="12" r="3" /><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4" /></>) },
  { id: 'predict', label: 'Predict', icon: icon(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" /></>) },
  { id: 'chat', label: 'Chat', icon: icon(<path d="M5 6h14v9H10l-4 3v-3H5z" />) },
  { id: 'ask', label: 'Ask', icon: icon(<><circle cx="12" cy="12" r="8" /><path d="M9.7 9.6a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.8-1.1 1.6M12 16.4v.1" /></>) },
];

// Phone: a bottom bar with every section. Desktop: Live is always on the left, so only the side panels are listed.
export function BottomNav({ tab, onChange }) {
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-lg">
        {TABS.map((t) => (
          <li key={t.id} className="flex-1">
            <button
              onClick={() => onChange(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`flex w-full flex-col items-center gap-0.5 border-t-2 py-2 text-[12px] font-medium transition active:scale-95 ${tab === t.id ? 'border-field text-field' : 'border-transparent text-ink-3'}`}
            >
              {t.icon}
              {t.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PanelTabs({ tab, onChange }) {
  return (
    <div role="tablist" aria-label="Fan zone" className="mb-3 hidden border-b border-rule lg:flex">
      {TABS.filter((t) => t.id !== 'live').map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={tab === t.id}
          onClick={() => onChange(t.id)}
          className={`-mb-px border-b-2 px-4 py-2 text-[14px] font-semibold transition ${tab === t.id ? 'border-field text-field' : 'border-transparent text-ink-3 hover:text-ink'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
