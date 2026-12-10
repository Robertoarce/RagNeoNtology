import type { ReactNode } from 'react';
import { GROUP_COLORS, GROUP_LABELS } from '../lib/format';
import type { ClassGroup } from '../lib/api';

export function Panel({
  children,
  className = '',
  flush = false,
}: {
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return <section className={`panel ${flush ? 'overflow-hidden' : 'p-4'} ${className}`}>{children}</section>;
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <span className="label">{children}</span>
      {right}
    </div>
  );
}

export function Stat({
  value,
  label,
  hint,
  accent = false,
}: {
  value: ReactNode;
  label: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div
        className={`display text-[26px] leading-none ${accent ? 'text-acid' : 'text-bone'} num`}
        style={accent ? { color: 'var(--acid)' } : undefined}
      >
        {value}
      </div>
      <div className="mt-1.5 truncate text-[11.5px] text-mute">{label}</div>
      {hint ? <div className="mt-0.5 truncate text-[11px] text-dim mono">{hint}</div> : null}
    </div>
  );
}

export function Chip({
  children,
  tone = 'default',
  dot = false,
  title,
}: {
  children: ReactNode;
  tone?: 'default' | 'acid' | 'rose' | 'mint';
  dot?: boolean;
  title?: string;
}) {
  const className =
    tone === 'acid' ? 'chip chip-acid' : tone === 'rose' ? 'chip chip-rose' : tone === 'mint' ? 'chip chip-mint' : 'chip';
  return (
    <span className={className} title={title}>
      {dot ? <span className="chip-dot" /> : null}
      {children}
    </span>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-white/15 border-t-white/70"
      style={{ width: size, height: size }}
    />
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 py-8 text-[12px] text-mute">
      <Spinner />
      <span className="mono">{label}…</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="panel p-4" style={{ borderColor: 'rgba(255,125,138,.35)' }}>
      <div className="label mb-1" style={{ color: '#ff9aa5' }}>
        Request failed
      </div>
      <p className="text-[13px] text-bone-dim">{error.message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-sm mt-3" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 h-8 w-8 rounded-full border border-white/10" />
      <div className="text-[13px] text-bone-dim">{title}</div>
      {body ? <div className="mt-1 max-w-[320px] text-[12px] text-dim">{body}</div> : null}
    </div>
  );
}

export function Legend({ groups, compact = false }: { groups?: ClassGroup[]; compact?: boolean }) {
  const entries = (groups ?? (Object.keys(GROUP_COLORS) as ClassGroup[])).filter(
    (group) => group !== 'knowledge',
  );
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1.5 ${compact ? 'text-[10px]' : 'text-[10.5px]'}`}>
      {entries.map((group) => (
        <span key={group} className="inline-flex items-center gap-1.5 text-mute">
          <span
            className="inline-block h-2 w-2 rounded-[2px]"
            style={{ background: GROUP_COLORS[group] }}
          />
          {GROUP_LABELS[group]}
        </span>
      ))}
    </div>
  );
}

export function Meter({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function KeyValue({ entries }: { entries: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[minmax(88px,auto)_1fr] gap-x-3 gap-y-1.5 text-[12px]">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-dim mono text-[10.5px] uppercase tracking-[0.08em] pt-[2px]">{key}</dt>
          <dd className="min-w-0 text-bone-dim break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
