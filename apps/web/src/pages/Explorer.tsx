import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, type ClassGroup, type GraphPayload, type Subgraph } from '../lib/api';
import { useAsync, useDebounced } from '../lib/hooks';
import { useDomain } from '../lib/domain';
import { GROUP_COLORS, GROUP_LABELS } from '../lib/format';
import { GraphView, type GraphApi, type LayoutName } from '../components/GraphView';
import { Chip, EmptyState, ErrorState, KeyValue, Legend, Loading, SectionLabel } from '../components/ui';

export function Explorer() {
  const domain = useDomain();
  const [layer, setLayer] = useState('');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query, 320);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layout, setLayout] = useState<LayoutName>('fcose');
  const [showLabels, setShowLabels] = useState(true);
  const [mode, setMode] = useState<'layer' | 'ego'>('layer');
  const [hiddenGroups, setHiddenGroups] = useState<Set<ClassGroup>>(new Set());
  const [pathFrom, setPathFrom] = useState('');
  const [pathTo, setPathTo] = useState('');
  const [pathIds, setPathIds] = useState<string[]>([]);
  const apiRef = useRef<GraphApi | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Deep link from the RAG console: /graph?node=<id> opens that node in ego mode.
  useEffect(() => {
    const node = searchParams.get('node');
    if (!node) return;
    setSelectedId(node);
    setMode('ego');
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Default to the domain's first layer once the config arrives.
  useEffect(() => {
    if (!layer && domain.layers.length) setLayer(domain.layers[0]!.id);
  }, [layer, domain.layers]);

  const layers = useAsync(() => api.layers(), []);
  const layerGraph = useAsync<GraphPayload>(
    () => api.graph(layer, debouncedQuery.trim() || undefined),
    [layer, debouncedQuery],
  );
  const ego = useAsync<Subgraph | null>(
    () => (selectedId && mode === 'ego' ? api.neighbors([selectedId], 2) : Promise.resolve(null)),
    [selectedId, mode],
  );
  const detail = useAsync(() => (selectedId ? api.node(selectedId) : Promise.resolve(null)), [selectedId]);
  const pathResult = useAsync(
    () => (pathFrom && pathTo && pathFrom !== pathTo ? api.path(pathFrom, pathTo) : Promise.resolve(null)),
    [pathFrom, pathTo],
  );

  useEffect(() => {
    if (pathResult.data?.path) setPathIds(pathResult.data.path.map((node) => node.id));
    else setPathIds([]);
  }, [pathResult.data]);

  const base: Subgraph | undefined = mode === 'ego' && ego.data ? ego.data : layerGraph.data;

  const graph = useMemo(() => {
    if (!base) return undefined;
    if (!hiddenGroups.size) return base;
    const keep = (group: ClassGroup) => !hiddenGroups.has(group);
    const nodes = base.nodes.filter((node) => keep(node.group));
    const ids = new Set(nodes.map((node) => node.id));
    return { nodes, edges: base.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)) };
  }, [base, hiddenGroups]);

  const groupCounts = useMemo(() => {
    const counts = new Map<ClassGroup, number>();
    for (const node of base?.nodes ?? []) counts.set(node.group, (counts.get(node.group) ?? 0) + 1);
    return counts;
  }, [base]);

  // How many distinct ontology classes each colour group actually holds in this
  // view — the panel filters by group, so it must not imply one class per row.
  const groupClasses = useMemo(() => {
    const map = new Map<ClassGroup, Set<string>>();
    for (const node of base?.nodes ?? []) {
      const set = map.get(node.group) ?? new Set<string>();
      set.add(node.type);
      map.set(node.group, set);
    }
    return map;
  }, [base]);

  const classTotal = useMemo(
    () => new Set((base?.nodes ?? []).map((node) => node.type)).size,
    [base],
  );

  const activeLayer = layers.data?.find((entry) => entry.id === layer);
  const isSearch = Boolean(debouncedQuery.trim());
  const loading = layerGraph.loading || (mode === 'ego' && ego.loading);

  const toggleGroup = (group: ClassGroup) => {
    setHiddenGroups((previous) => {
      const next = new Set(previous);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const exportPng = () => {
    const dataUrl = apiRef.current?.png();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `supplygraph-${layer}${selectedId ? `-${selectedId}` : ''}.png`;
    link.click();
  };

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* ── left controls ─────────────────────────────────────────────────── */}
      <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-b border-white/[0.06] p-3.5 lg:w-[228px] lg:border-b-0 lg:border-r">
        <div>
          <SectionLabel
            right={
              <span className="mono text-[9.5px] text-dim">{(layers.data ?? []).length} layers</span>
            }
          >
            Layers
          </SectionLabel>
          {/* Every layer is visible at once — a closed <select> hid six of them. */}
          <ul className="space-y-0.5">
            {(layers.data ?? []).map((entry) => {
              const active = entry.id === layer;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => setLayer(entry.id)}
                    className={`flex w-full items-center gap-2 rounded-md px-1.5 py-[5px] text-left transition-colors ${
                      active ? 'bg-white/[0.06] text-bone' : 'text-bone-dim hover:bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className="h-3 w-[2px] shrink-0 rounded-full"
                      style={{ background: 'var(--acid)', opacity: active ? 1 : 0 }}
                    />
                    <span className="flex-1 truncate text-[11.5px]">{entry.label}</span>
                    <span className="mono text-[9px] text-dim">
                      {entry.classCount ? `${entry.classCount} cl` : '—'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-[10.5px] leading-snug text-dim">
            {isSearch ? `Search results for “${debouncedQuery}”` : activeLayer?.description}
          </p>
        </div>

        <div>
          <SectionLabel>Search</SectionLabel>
          <input
            className="field !h-[32px] !text-[12px]"
            placeholder={domain.copy.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] p-1">
          <button
            type="button"
            onClick={() => setMode('layer')}
            className={`flex-1 rounded-md px-2 py-1 text-[11px] transition-colors ${
              mode === 'layer' ? 'bg-white/[0.08] text-bone' : 'text-mute hover:text-bone-dim'
            }`}
          >
            Layer
          </button>
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => setMode('ego')}
            className={`flex-1 rounded-md px-2 py-1 text-[11px] transition-colors disabled:opacity-40 ${
              mode === 'ego' ? 'bg-white/[0.08] text-bone' : 'text-mute hover:text-bone-dim'
            }`}
          >
            Ego network
          </button>
        </div>

        <div>
          <SectionLabel right={<span className="mono text-[9.5px] text-dim">{classTotal} classes</span>}>
            Groups
          </SectionLabel>
          <ul className="space-y-0.5">
            {[...groupCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([group, count]) => {
                const hidden = hiddenGroups.has(group);
                return (
                  <li key={group}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group)}
                      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-white/[0.03]"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-[2px] transition-opacity"
                        style={{ background: GROUP_COLORS[group], opacity: hidden ? 0.22 : 1 }}
                      />
                      <span className={`flex-1 text-[11.5px] ${hidden ? 'text-dim line-through' : 'text-bone-dim'}`}>
                        {GROUP_LABELS[group]}
                        <span className="mono ml-1 text-[9px] text-dim">
                          {groupClasses.get(group)?.size ?? 0} cl
                        </span>
                      </span>
                      <span className="num text-[10px] text-dim">{count}</span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>

        <div>
          <SectionLabel>Path finder</SectionLabel>
          <div className="space-y-1.5">
            <select className="field !h-[30px] !text-[11px]" value={pathFrom} onChange={(event) => setPathFrom(event.target.value)}>
              <option value="">From…</option>
              {(base?.nodes ?? [])
                .slice()
                .sort((a, b) => a.label.localeCompare(b.label))
                .map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.label}
                  </option>
                ))}
            </select>
            <select className="field !h-[30px] !text-[11px]" value={pathTo} onChange={(event) => setPathTo(event.target.value)}>
              <option value="">To…</option>
              {(base?.nodes ?? [])
                .slice()
                .sort((a, b) => a.label.localeCompare(b.label))
                .map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.label}
                  </option>
                ))}
            </select>
          </div>
          {pathResult.loading ? (
            <p className="mt-1.5 text-[10.5px] text-dim">Tracing…</p>
          ) : pathIds.length ? (
            <p className="mt-1.5 text-[10.5px] text-dim">
              <span className="text-acid" style={{ color: 'var(--acid)' }}>
                {pathIds.length} hops
              </span>{' '}
              highlighted.
            </p>
          ) : pathFrom && pathTo ? (
            <p className="mt-1.5 text-[10.5px] text-dim">No path within 6 hops.</p>
          ) : null}
        </div>

        <div className="mt-auto hidden pt-2 lg:block">
          <p className="text-[10px] leading-relaxed text-dim">
            Nodes are sized by degree. Dashed edges are shortcuts materialised at load time
            from the structure of the data itself.
          </p>
        </div>
      </aside>

      {/* ── canvas ────────────────────────────────────────────────────────── */}
      <div className="relative flex min-h-[420px] min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-white/[0.08] p-0.5">
              {(['fcose', 'dagre', 'concentric'] as LayoutName[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setLayout(name)}
                  className={`rounded-md px-2 py-[3px] text-[10.5px] capitalize transition-colors ${
                    layout === name ? 'bg-white/[0.08] text-bone' : 'text-mute hover:text-bone-dim'
                  }`}
                >
                  {name === 'concentric' ? 'radial' : name}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowLabels((value) => !value)}>
              {showLabels ? 'Labels on' : 'Labels off'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => apiRef.current?.fit()}>
              Fit
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportPng}>
              PNG
            </button>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'ego' ? <Chip tone="acid">ego · 2 hops</Chip> : null}
            <span className="mono text-[10px] text-dim">
              {graph ? `${graph.nodes.length} nodes · ${graph.edges.length} edges` : '—'}
            </span>
          </div>
        </div>

        <div className="graph-shell relative min-h-0 flex-1">
          <div className="graph-grid" />
          {loading && !graph ? (
            <div className="absolute inset-0 grid place-items-center">
              <Loading label="Querying graph" />
            </div>
          ) : layerGraph.error ? (
            <div className="absolute inset-0 grid place-items-center p-6">
              <ErrorState error={layerGraph.error} onRetry={layerGraph.reload} />
            </div>
          ) : graph && graph.nodes.length ? (
            <GraphView
              nodes={graph.nodes}
              edges={graph.edges}
              layout={layout}
              showLabels={showLabels}
              selectedId={selectedId}
              highlightIds={pathIds.length ? pathIds : undefined}
              dimOthers={pathIds.length > 0}
              apiRef={apiRef}
              onSelect={setSelectedId}
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6">
              <EmptyState
                title={isSearch ? 'Nothing matched that search' : 'No nodes in this layer'}
                body={isSearch ? 'Try a supplier, item or order reference.' : 'Pick another layer from the left.'}
              />
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-white/[0.07] bg-ink-950/80 px-2.5 py-2 backdrop-blur">
            <Legend compact groups={[...groupCounts.keys()]} />
          </div>
        </div>
      </div>

      {/* ── inspector ─────────────────────────────────────────────────────── */}
      <aside className="w-full shrink-0 overflow-y-auto border-t border-white/[0.06] p-3.5 lg:w-[304px] lg:border-l lg:border-t-0">
        {selectedId && detail.data ? (
          <Inspector node={detail.data.node} relations={detail.data.relations} onSelect={setSelectedId} onFocus={() => setMode('ego')} />
        ) : selectedId ? (
          <Loading label="Inspecting" />
        ) : (
          <div className="flex h-full flex-col items-start justify-center gap-2 py-8">
            <div className="label">Inspector</div>
            <p className="text-[12px] leading-relaxed text-mute">
              Select any node to see its ontology class, properties and relationships. Every edge
              you see is a property declared in the ontology.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

function Inspector({
  node,
  relations,
  onSelect,
  onFocus,
}: {
  node: import('../lib/api').NodeDTO;
  relations: Array<{
    rel: string;
    label: string;
    direction: 'out' | 'in';
    other: { id: string; label: string; type: string; classLabel: string } | null;
  }>;
  onSelect: (id: string) => void;
  onFocus: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const entries = Object.entries(node.props)
    .filter(([, value]) => value !== null && value !== '')
    .sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="rise">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-[2px]" style={{ background: GROUP_COLORS[node.group] }} />
        <span className="label !text-[9.5px]">{node.classLabel}</span>
        <button
          type="button"
          className="ml-auto mono text-[9.5px] text-dim hover:text-bone-dim"
          onClick={async () => {
            await navigator.clipboard?.writeText(node.id);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
        >
          {copied ? 'copied' : node.id}
        </button>
      </div>
      <h2 className="display mt-1.5 text-[17px] leading-snug text-bone">{node.label}</h2>
      {node.description ? (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-mute">{node.description}</p>
      ) : null}

      <div className="mt-3 flex gap-1.5">
        <button type="button" className="btn btn-sm flex-1" onClick={onFocus}>
          Focus network
        </button>
      </div>

      <div className="mt-4">
        <SectionLabel right={<span className="mono text-[9.5px] text-dim">{entries.length}</span>}>
          Properties
        </SectionLabel>
        <KeyValue
          entries={entries.map(([key, value]) => [
            key,
            typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value),
          ])}
        />
      </div>

      <div className="mt-4">
        <SectionLabel right={<span className="mono text-[9.5px] text-dim">{relations.length}</span>}>
          Relationships
        </SectionLabel>
        <ul className="space-y-0.5">
          {relations.map((relation, index) => (
            <li key={`${relation.rel}-${relation.other?.id ?? index}`}>
              <button
                type="button"
                onClick={() => relation.other && onSelect(relation.other.id)}
                className="group flex w-full items-start gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
              >
                <span className="mono mt-[1px] w-[13px] shrink-0 text-[10px] text-dim">
                  {relation.direction === 'out' ? '→' : '←'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mono block text-[9.5px] uppercase tracking-[0.06em] text-dim">
                    {relation.label}
                  </span>
                  <span className="block truncate text-[12px] text-bone-dim group-hover:text-bone">
                    {relation.other?.label ?? '—'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
