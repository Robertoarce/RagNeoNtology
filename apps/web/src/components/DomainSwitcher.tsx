import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useDomain } from '../lib/domain';

/**
 * Shows which domain this page is serving, and switches to another one.
 *
 * A switch is a full page load to /switch/:id; the gateway stores the choice in
 * a cookie and redirects. That is deliberate — it guarantees nothing from the
 * previous domain survives in memory.
 */
export function DomainSwitcher() {
  const domain = useDomain();
  const [open, setOpen] = useState(false);
  const directory = useAsync(() => api.domainDirectory(), []);
  const domains = directory.data?.domains ?? [];
  const current = domains.find((entry) => entry.id === domain.id);
  const color = current?.color ?? 'var(--acid)';

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [open]);

  return (
    <div className="relative border-b border-white/[0.06] px-2.5 py-2.5">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="flex w-full items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 py-2 text-left transition-colors hover:border-white/[0.16] hover:bg-white/[0.04]"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
        <span className="min-w-0 flex-1">
          <span className="label !text-[8.5px] leading-none">You are using</span>
          <span className="mt-0.5 block truncate text-[12px] leading-tight text-bone">
            {current?.label ?? domain.brand.name}
          </span>
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-dim">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          className="absolute left-2 right-2 z-50 mt-1.5 overflow-hidden rounded-lg border border-white/[0.12] bg-ink-800 shadow-2xl"
          role="listbox"
        >
          {domains.length ? (
            domains.map((entry) => (
              <a
                key={entry.id}
                href={`/switch/${entry.id}`}
                role="option"
                aria-selected={entry.id === domain.id}
                className={`flex items-start gap-2 border-b border-white/[0.05] px-2.5 py-2 no-underline last:border-0 ${
                  entry.id === domain.id ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <span className="mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: entry.color }} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[12px] text-bone">{entry.label}</span>
                    {entry.id === domain.id ? (
                      <span className="mono text-[8px] uppercase tracking-[0.08em] text-dim">current</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[10.5px] text-mute">{entry.blurb}</span>
                  <span className="mono mt-0.5 flex items-center gap-1 text-[8.5px] uppercase tracking-[0.06em] text-dim">
                    <span
                      className="h-1 w-1 rounded-full"
                      style={{ background: entry.online ? '#45e0c8' : '#ff7d8a' }}
                    />
                    {entry.online ? entry.backend : 'offline'}
                    {entry.online && entry.classes ? ` · ${entry.classes} classes` : ''}
                    {entry.online && entry.nodes ? ` · ${entry.nodes} nodes` : ''}
                  </span>
                </span>
              </a>
            ))
          ) : (
            <p className="px-2.5 py-2 text-[10.5px] leading-relaxed text-mute">
              {directory.loading ? 'Checking domains…' : 'Only available when served through the gateway.'}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
