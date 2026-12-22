export const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ask', label: 'Ask' },
];

// Phone: bottom bar with every tab. Desktop: Live is always on the left, so only the side panels are listed.
export function BottomNav({ tab, onChange }) {
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto flex max-w-lg">
        {TABS.map((t) => (
          <li key={t.id} className="flex-1">
            <button onClick={() => onChange(t.id)} aria-current={tab === t.id ? 'page' : undefined}
              className={`w-full py-3.5 text-sm font-semibold transition active:scale-95 ${tab === t.id ? 'text-accent' : 'text-muted'}`}>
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
    <div role="tablist" aria-label="Side panel" className="mb-3 hidden gap-1 rounded-xl bg-surface p-1 lg:flex">
      {TABS.filter((t) => t.id !== 'live').map((t) => (
        <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => onChange(t.id)}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-accent text-night' : 'text-muted hover:text-ink'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
