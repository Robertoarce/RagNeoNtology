import { useEffect, useMemo, useState } from 'react';
import { api, type OntologyClass } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { GROUP_COLORS, GROUP_LABELS } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, ErrorState, KeyValue, Loading, SectionLabel, Stat } from '../components/ui';

export function Ontology() {
  const ontology = useAsync(() => api.ontology(), []);
  const [selected, setSelected] = useState<string>('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set(['sg:EngineeringObject', 'sg:ProcurementObject']));

  const data = ontology.data;

  // Default to the first concrete class of whichever ontology is loaded.
  useEffect(() => {
    if (selected || !data) return;
    const first = data.classes.find((cls) => !cls.abstract) ?? data.classes[0];
    if (first) setSelected(first.id);
  }, [selected, data]);

  const graph = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    const nodes = data.classes.map((cls) => ({
      id: cls.id,
      type: cls.id,
      classLabel: cls.label,
      group: cls.group,
      shape: cls.shape,
      label: cls.label,
      props: { abstract: cls.abstract ? 'true' : 'false' },
      description: cls.comment,
    }));
    const edges = data.classes
      .filter((cls) => cls.parent)
      .map((cls) => ({
        id: `${cls.id}|subClassOf|${cls.parent}`,
        source: cls.id,
        target: cls.parent!,
        rel: 'rdfs:subClassOf',
        type: 'SUBCLASS_OF',
        label: 'subClassOf',
      }));
    return { nodes, edges };
  }, [data]);

  const selectedClass = data?.classes.find((cls) => cls.id === selected);
  const ancestors = useMemo(() => {
    if (!data || !selectedClass) return new Set<string>();
    const chain = new Set<string>();
    let cursor: OntologyClass | undefined = selectedClass;
    while (cursor) {
      chain.add(cursor.id);
      const parentId: string | undefined = cursor.parent;
      cursor = data.classes.find((cls) => cls.id === parentId);
    }
    return chain;
  }, [data, selectedClass]);

  const outgoing = data?.objectProperties.filter((prop) => prop.domain === selected) ?? [];
  const incoming = data?.objectProperties.filter((prop) => prop.range === selected) ?? [];
  const attributes = data?.datatypeProperties.filter((prop) => prop.domain === selected) ?? [];
  const inheritedAttributes = useMemo(() => {
    if (!data || !selectedClass) return [];
    return data.datatypeProperties.filter(
      (prop) => ancestors.has(prop.domain) && prop.domain !== selected,
    );
  }, [data, selectedClass, ancestors]);

  if (ontology.loading) return <div className="p-6"><Loading label="Loading ontology" /></div>;
  if (ontology.error) return <div className="p-6"><ErrorState error={ontology.error} onRetry={ontology.reload} /></div>;
  if (!data) return null;

  const tree = buildTree(data.classes);

  return (
    <div className="flex h-full min-h-0 flex-col xl:flex-row">
      {/* tree */}
      <aside className="w-full shrink-0 overflow-y-auto border-b border-white/[0.06] p-3.5 xl:w-[248px] xl:border-b-0 xl:border-r">
        <div className="mb-3">
          <div className="label">Class tree</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <Chip tone="acid">v{data.version}</Chip>
            <Chip>{data.classes.length} classes</Chip>
          </div>
        </div>
        <ul className="space-y-0.5">
          {tree.map((node) => (
            <TreeNode
              key={node.id}
              node={node}
              depth={0}
              selected={selected}
              onSelect={setSelected}
              collapsed={collapsed}
              onToggle={(id) =>
                setCollapsed((previous) => {
                  const next = new Set(previous);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
            />
          ))}
        </ul>
      </aside>

      {/* graph */}
      <div className="relative flex min-h-[380px] min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
          <div>
            <span className="label">Class hierarchy</span>
            <span className="mono ml-2 text-[10px] text-dim">rdfs:subClassOf · {graph.edges.length} axioms</span>
          </div>
          <span className="mono text-[10px] text-dim">{data.namespace}</span>
        </div>
        <div className="graph-shell relative min-h-0 flex-1">
          <div className="graph-grid" />
          <GraphView
            nodes={graph.nodes}
            edges={graph.edges}
            layout="fcose"
            selectedId={selected}
            onSelect={(id) => id && setSelected(id)}
            showLabels
            compact
            fitPadding={34}
          />
        </div>
        <div className="border-t border-white/[0.06] px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {([...new Set(data.classes.map((cls) => cls.group))] as Array<keyof typeof GROUP_LABELS>)
              .filter((group) => group !== 'knowledge')
              .map((group) => (
                <span key={group} className="inline-flex items-center gap-1.5 text-[10px] text-mute">
                  <span className="h-2 w-2 rounded-[2px]" style={{ background: GROUP_COLORS[group] }} />
                  {GROUP_LABELS[group]}
                </span>
              ))}
          </div>
        </div>
      </div>

      {/* detail */}
      <aside className="w-full shrink-0 overflow-y-auto border-t border-white/[0.06] p-3.5 xl:w-[360px] xl:border-l xl:border-t-0">
        {selectedClass ? (
          <div className="rise">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: GROUP_COLORS[selectedClass.group] }} />
              <span className="label !text-[9.5px]">{selectedClass.abstract ? 'abstract class' : 'concrete class'}</span>
            </div>
            <h2 className="display mt-1.5 text-[18px] text-bone">{selectedClass.label}</h2>
            <code className="mono mt-0.5 block text-[10px] text-dim">{selectedClass.id}</code>
            <p className="mt-2 text-[11.5px] leading-relaxed text-mute">{selectedClass.comment}</p>

            <div className="mt-3 flex flex-wrap gap-1">
              {(selectedClass.keywords ?? []).map((keyword) => (
                <span key={keyword} className="chip !h-[18px] !text-[9px]">
                  {keyword}
                </span>
              ))}
            </div>

            {selectedClass.requiredProps?.length ? (
              <div className="mt-4 rounded-lg border p-2.5" style={{ borderColor: 'rgba(216,255,62,.34)', background: 'rgba(216,255,62,.06)' }}>
                <div className="label !text-[9px] mb-1">Required on every instance</div>
                <div className="flex flex-wrap gap-1">
                  {selectedClass.requiredProps.map((prop) => (
                    <span key={prop} className="chip chip-acid !h-[18px] !text-[9px]">
                      {prop}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-5">
              <SectionLabel right={<span className="mono text-[9.5px] text-dim">{outgoing.length}</span>}>
                Outgoing relations
              </SectionLabel>
              <ul className="space-y-1">
                {outgoing.map((prop) => (
                  <li key={prop.id} className="rounded-md border border-white/[0.05] bg-white/[0.015] px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="mono text-[10.5px] text-bone-dim">{prop.label}</span>
                      <span className="mono ml-auto text-[9px] text-dim">
                        → {shortName(prop.range)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <div className="h-[3px] w-10 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full" style={{ width: `${prop.traversal * 100}%`, background: 'var(--acid)' }} />
                      </div>
                      <span className="mono text-[8.5px] text-dim">traversal {prop.traversal.toFixed(1)}</span>
                      {prop.derived ? <span className="chip !h-[15px] !text-[8px]">derived</span> : null}
                    </div>
                  </li>
                ))}
                {!outgoing.length ? <li className="text-[11px] text-dim">No declared outgoing relations.</li> : null}
              </ul>
            </div>

            <div className="mt-4">
              <SectionLabel right={<span className="mono text-[9.5px] text-dim">{incoming.length}</span>}>
                Incoming relations
              </SectionLabel>
              <ul className="space-y-0.5">
                {incoming.map((prop) => (
                  <li key={prop.id} className="flex items-center gap-1.5 px-2 py-1 text-[11px]">
                    <span className="mono text-[9px] text-dim">{shortName(prop.domain)}</span>
                    <span className="mono text-[9px] uppercase tracking-[0.04em] text-dim">→</span>
                    <span className="mono text-[10.5px] text-bone-dim">{prop.label}</span>
                  </li>
                ))}
                {!incoming.length ? <li className="text-[11px] text-dim">Nothing points here.</li> : null}
              </ul>
            </div>

            <div className="mt-4">
              <SectionLabel right={<span className="mono text-[9.5px] text-dim">{attributes.length + inheritedAttributes.length}</span>}>
                Attributes
              </SectionLabel>
              <ul className="space-y-0.5">
                {[...attributes, ...inheritedAttributes].map((prop) => (
                  <li key={prop.id} className="flex items-baseline gap-2 px-1 py-[3px] text-[11px]">
                    <span className="text-bone-dim">{prop.label}</span>
                    <span className="mono ml-auto text-[9px] text-dim">{prop.range.replace('xsd:', '')}</span>
                    {prop.unit ? <span className="mono text-[9px] text-dim">{prop.unit}</span> : null}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
              <Stat value={data.classes.length} label="classes" />
              <Stat value={data.objectProperties.length} label="relations" />
              <Stat value={data.datatypeProperties.length} label="attributes" />
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

function shortName(id: string): string {
  return id.replace('sg:', '');
}

interface TreeNodeData {
  id: string;
  label: string;
  group: keyof typeof GROUP_COLORS;
  abstract?: boolean;
  children: TreeNodeData[];
}

function buildTree(classes: OntologyClass[]): TreeNodeData[] {
  const map = new Map<string, TreeNodeData>();
  for (const cls of classes) {
    map.set(cls.id, {
      id: cls.id,
      label: cls.label,
      group: cls.group,
      abstract: cls.abstract,
      children: [],
    });
  }
  const roots: TreeNodeData[] = [];
  for (const cls of classes) {
    const node = map.get(cls.id)!;
    if (cls.parent && map.has(cls.parent)) map.get(cls.parent)!.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function TreeNode({
  node,
  depth,
  selected,
  onSelect,
  collapsed,
  onToggle,
}: {
  node: TreeNodeData;
  depth: number;
  selected: string;
  onSelect: (id: string) => void;
  collapsed: Set<string>;
  onToggle: (id: string) => void;
}) {
  const isCollapsed = collapsed.has(node.id);
  const hasChildren = node.children.length > 0;
  return (
    <li>
      <div
        className={`group flex items-center gap-1 rounded-md pr-1 transition-colors ${
          selected === node.id ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
        }`}
        style={{ paddingLeft: depth * 10 + 2 }}
      >
        <button
          type="button"
          onClick={() => hasChildren && onToggle(node.id)}
          className={`grid h-4 w-4 shrink-0 place-items-center rounded text-[8px] text-dim ${
            hasChildren ? 'hover:text-bone-dim' : 'opacity-0'
          }`}
          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
        >
          {isCollapsed ? '▸' : '▾'}
        </button>
        <button
          type="button"
          onClick={() => onSelect(node.id)}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-[3px] text-left"
        >
          <span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: GROUP_COLORS[node.group] }} />
          <span
            className={`truncate text-[11.5px] ${
              selected === node.id ? 'text-bone' : node.abstract ? 'text-mute italic' : 'text-bone-dim'
            }`}
          >
            {node.label}
          </span>
        </button>
      </div>
      {hasChildren && !isCollapsed ? (
        <ul className="space-y-0.5">
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selected={selected}
              onSelect={onSelect}
              collapsed={collapsed}
              onToggle={onToggle}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
