import { useEffect } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './lib/api';
import { useAsync } from './lib/hooks';
import { HealthContext, useHealth } from './lib/health';
import { DomainContext, useDomain, type DomainConfig } from './lib/domain';
import { DomainSwitcher } from './components/DomainSwitcher';
import { Overview } from './pages/Overview';
import { Explorer } from './pages/Explorer';
import { Console } from './pages/Console';
import { Ontology } from './pages/Ontology';
import { Analytics } from './pages/Analytics';
import { Documents } from './pages/Documents';

/* ── icons (inline, no icon dependency) ─────────────────────────────────── */
const iconProps = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const Icons = {
  grid: () => (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  graph: () => (
    <svg {...iconProps}>
      <circle cx="6" cy="6" r="2.4" />
      <circle cx="18" cy="8" r="2.4" />
      <circle cx="9" cy="18" r="2.4" />
      <path d="M8.1 7 15.7 7.7M7 8.2 8.4 15.6M16.6 10.2 10.6 16.4" />
    </svg>
  ),
  spark: () => (
    <svg {...iconProps}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </svg>
  ),
  layers: () => (
    <svg {...iconProps}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  ),
  activity: () => (
    <svg {...iconProps}>
      <path d="M3 12h4l2.5-7 4 14 2.5-7h5" />
    </svg>
  ),
  files: () => (
    <svg {...iconProps}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  ),
  arrow: () => (
    <svg {...iconProps} width={14} height={14}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
};

const NAV = [
  {
    section: 'Workbench',
    items: [
      { to: '/', label: 'Overview', icon: Icons.grid, end: true },
      { to: '/graph', label: 'Graph explorer', icon: Icons.graph },
      { to: '/ask', label: 'RAG console', icon: Icons.spark },
    ],
  },
  {
    section: 'Reference',
    items: [
      { to: '/ontology', label: 'Ontology', icon: Icons.layers },
      { to: '/documents', label: 'Documents', icon: Icons.files },
    ],
  },
  {
    section: 'Analysis',
    items: [{ to: '/analytics', label: 'Insights', icon: Icons.activity }],
  },
];

const PAGE_META: Record<string, { title: string; kicker: string }> = {
  '/': { title: 'Overview', kicker: 'How the retriever works' },
  '/graph': { title: 'Graph explorer', kicker: 'Traverse the knowledge graph' },
  '/ask': { title: 'RAG console', kicker: 'Ask, then inspect the evidence' },
  '/ontology': { title: 'Ontology', kicker: 'Classes, properties and constraints' },
  '/documents': { title: 'Documents', kicker: 'The retrieval corpus' },
  '/analytics': { title: 'Insights', kicker: 'Impact, safety and substitutions' },
};

function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden>
      <path d="M16 6.5 25 11.6v10.8L16 27.5 7 22.4V11.6L16 6.5Z" stroke="var(--acid)" strokeWidth="1.3" opacity="0.9" />
      <circle cx="16" cy="16.8" r="2.6" fill="var(--acid)" />
      <circle cx="16" cy="6.5" r="1.7" fill="#eceae4" />
      <circle cx="25" cy="11.6" r="1.7" fill="#eceae4" />
      <circle cx="7" cy="11.6" r="1.7" fill="#eceae4" />
      <path d="M16 9.2v5M22.7 12.6 18 15.2M9.3 12.6 14 15.2" stroke="#eceae4" strokeWidth="0.9" opacity="0.5" />
    </svg>
  );
}

function StatusChips() {
  const health = useHealth();
  if (health.loading || !health.data) {
    return <span className="chip"><span className="chip-dot" style={{ background: '#5c636d' }} />connecting</span>;
  }
  const { backend, stats, embedder, llm, warning } = health.data;
  return (
    <div className="flex items-center gap-2">
      <span className={`chip ${backend === 'neo4j' ? 'chip-mint' : 'chip-rose'}`} title={warning ?? undefined}>
        <span className="chip-dot" />
        {backend === 'neo4j' ? 'Neo4j' : 'In-process'}
      </span>
      <span className="chip" title="Entities in the graph">
        <span className="num text-bone-dim">{stats.nodes}</span> entities
      </span>
      <span className="chip hidden lg:inline-flex" title="Retrieval embedding model">
        {embedder.name.startsWith('local') ? 'hash-embed' : 'dense-embed'} · {embedder.dimensions}d
      </span>
      <span className="chip hidden xl:inline-flex" title={llm.reason ?? 'Answer model'}>
        {llm.configured ? llm.model : 'extractive'}
      </span>
    </div>
  );
}

function Sidebar() {
  const health = useHealth();
  const domain = useDomain();
  const stats = health.data?.stats;
  return (
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-white/[0.06] bg-ink-900 md:flex">
      <div className="flex h-[58px] items-center gap-2.5 border-b border-white/[0.06] px-4">
        <BrandMark />
        <div className="min-w-0">
          <div className="display truncate text-[13.5px] leading-tight text-bone">{domain.brand.name}</div>
          <div className="label !text-[9px] leading-tight">{domain.brand.tagline}</div>
        </div>
      </div>

      <DomainSwitcher />

      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        {NAV.map((group) => (
          <div key={group.section} className="mb-5">
            <div className="label mb-1.5 px-2">{group.section}</div>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      [
                        'group relative flex items-center gap-2.5 rounded-lg px-2 py-[7px] text-[12.5px] transition-colors',
                        isActive
                          ? 'bg-white/[0.045] text-bone'
                          : 'text-mute hover:bg-white/[0.025] hover:text-bone-dim',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full transition-opacity"
                          style={{ background: 'var(--acid)', opacity: isActive ? 1 : 0 }}
                        />
                        <span className={isActive ? 'text-acid' : 'text-dim group-hover:text-mute'} style={isActive ? { color: 'var(--acid)' } : undefined}>
                          <item.icon />
                        </span>
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
          <div className="label !text-[9px]">Knowledge graph</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="num text-[15px] text-bone">{stats?.nodes ?? '—'}</span>
            <span className="text-[11px] text-dim">entities</span>
          </div>
          <div className="mt-0.5 text-[11px] text-dim">
            <span className="num">{stats?.edges ?? '—'}</span> relationships ·{' '}
            <span className="num">{stats?.chunks ?? '—'}</span> chunks
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 px-0.5">
          <span className="h-1 w-1 rounded-full bg-acid pulse-soft" style={{ background: 'var(--acid)' }} />
          <span className="mono text-[9.5px] uppercase tracking-[0.1em] text-dim">live · neo4j 5.26</span>
        </div>
      </div>
    </aside>
  );
}

function MobileNav() {
  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-white/[0.06] bg-ink-900 px-3 py-2 md:hidden">
      {NAV.flatMap((group) => group.items).map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={(item as { end?: boolean }).end}
          className={({ isActive }) =>
            `whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] ${
              isActive ? 'bg-white/[0.06] text-bone' : 'text-mute'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </div>
  );
}

function Topbar() {
  const { pathname } = useLocation();
  const meta = PAGE_META[pathname] ?? PAGE_META['/']!;
  return (
    <header className="flex h-[58px] shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-ink-950/60 px-4 backdrop-blur md:px-6">
      <div className="min-w-0">
        <h1 className="display truncate text-[15px] leading-tight text-bone">{meta.title}</h1>
        <p className="truncate text-[11.5px] text-dim">{meta.kicker}</p>
      </div>
      <div className="flex items-center gap-2.5">
        <StatusChips />
        <NavLink to="/ask" className="btn btn-primary btn-sm hidden sm:inline-flex">
          Ask the graph
          <Icons.arrow />
        </NavLink>
      </div>
    </header>
  );
}

function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center">
      <div className="label">404</div>
      <p className="text-[14px] text-bone-dim">That route does not exist.</p>
      <NavLink to="/" className="btn btn-sm mt-2">
        Back to overview
      </NavLink>
    </div>
  );
}

export default function App() {
  const health = useAsync(() => api.health(), []);
  const domain = useAsync<DomainConfig>(() => api.domain(), []);

  // The palette follows the active domain.
  useEffect(() => {
    if (domain.data?.id) document.documentElement.dataset.domain = domain.data.id;
  }, [domain.data?.id]);

  return (
    <DomainContext.Provider value={domain.data ?? null}>
      <HealthContext.Provider value={health}>
        <div className="flex h-full min-h-0">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileNav />
            <Topbar />
            <main className="min-h-0 flex-1 overflow-y-auto">
              <Routes>
                <Route path="/" element={<Overview />} />
                <Route path="/graph" element={<Explorer />} />
                <Route path="/ask" element={<Console />} />
                <Route path="/ontology" element={<Ontology />} />
                <Route path="/documents" element={<Documents />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
          </div>
        </div>
      </HealthContext.Provider>
    </DomainContext.Provider>
  );
}

