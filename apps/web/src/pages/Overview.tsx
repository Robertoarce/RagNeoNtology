import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type AskPayload, type GraphPayload } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatNumber } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, Legend, Loading, Panel, SectionLabel, Stat } from '../components/ui';
import { useHealth } from '../lib/health';

const PIPELINE = [
  {
    step: '01',
    title: 'Link the entities',
    body: 'The question is matched against an alias table of every supplier, item, order and risk, then against the entity full-text index. This is where "MagTech" becomes sup-magtech.',
    tech: 'alias index · entityFulltext',
    metric: 'link',
  },
  {
    step: '02',
    title: 'Retrieve passages',
    body: 'Three retrievers run at once: BM25 over the corpus, dense similarity from the 384-dimension embedding index, and adjacency from the entities just linked. Scores are fused.',
    tech: 'chunkFulltext + chunkEmbeddings',
    metric: 'chunks',
  },
  {
    step: '03',
    title: 'Walk the graph',
    body: 'Seed entities are expanded two hops along relationships the ontology declares traversable. Domain and range checks mean a traversal can never produce a type-invalid fact.',
    tech: 'MATCH (a)-[r]-(b) · depth 2',
    metric: 'expand',
  },
  {
    step: '04',
    title: 'Assemble the context',
    body: 'Facts are ranked by hop distance and ontology traversal weight; passages by fusion score. Everything becomes a numbered citation the answer must use.',
    tech: '[F1…Fn] triples + [D1…Dn] passages',
    metric: 'facts',
  },
  {
    step: '05',
    title: 'Answer with evidence',
    body: 'An LLM is called with a citation-only contract, falling back to a deterministic composer when no key is configured. Every sentence is traceable to a fact or a passage.',
    tech: 'chat completions · extractive fallback',
    metric: 'total',
  },
];

const SAMPLE_QUESTION = 'Why is the AX-200 build at risk this quarter?';

export function Overview() {
  const navigate = useNavigate();
  const health = useHealth();
  const [trace, setTrace] = useState<AskPayload | null>(null);
  const [traceError, setTraceError] = useState<string | null>(null);

  const graph = useAsync<GraphPayload>(() => api.graph('supply'), []);
  const suggestions = useAsync(() => api.suggestions(), []);

  useEffect(() => {
    let alive = true;
    api
      .ask(SAMPLE_QUESTION)
      .then((payload) => {
        if (alive) setTrace(payload);
      })
      .catch((error: Error) => {
        if (alive) setTraceError(error.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  const stats = health.data?.stats;
  const previewGroups = [...new Set((graph.data?.nodes ?? []).map((node) => node.group))];

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-7 md:px-7">
      {/* ── hero ─────────────────────────────────────────────────────────── */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="rise pt-1">
          <div className="mb-4 flex items-center gap-2">
            <Chip tone="acid" dot>
              GraphRAG · supply chain
            </Chip>
            <Chip>Neo4j 5.26</Chip>
            <Chip>OWL</Chip>
          </div>
          <h2 className="display max-w-[15ch] text-[38px] leading-[1.05] text-bone md:text-[46px]">
            Answers built from the graph, not only from text.
          </h2>
          <p className="mt-4 max-w-[52ch] text-[14px] leading-relaxed text-bone-dim">
            SupplyGraph answers procurement and production questions by combining a formal
            supply-chain ontology, a Neo4j knowledge graph and a document corpus. Every claim is
            cited — to a graph fact or to the clause in the source document.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/ask')}>
              Ask the graph
              <span aria-hidden>→</span>
            </button>
            <button type="button" className="btn" onClick={() => navigate('/graph')}>
              Explore the diagram
            </button>
            <Link to="/ontology" className="btn btn-ghost">
              Read the ontology
            </Link>
          </div>
          <div className="mt-7 grid max-w-[420px] grid-cols-3 gap-4">
            <Stat value={stats ? formatNumber(stats.nodes) : '—'} label="entities" />
            <Stat value={stats ? formatNumber(stats.edges) : '—'} label="relationships" />
            <Stat value={stats ? formatNumber(stats.chunks) : '—'} label="passages" />
          </div>
        </div>

        {/* live trace */}
        <Panel className="rise overflow-hidden !p-0" flush>
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
            <span className="label">Live retrieval trace</span>
            <span className="chip">
              <span className="chip-dot" style={{ background: '#45e0c8' }} />
              {trace ? `${trace.retrieval.timings.total} ms` : 'running'}
            </span>
          </div>
          <div className="px-4 pt-3.5">
            <p className="text-[13px] leading-snug text-bone">“{SAMPLE_QUESTION}”</p>
          </div>
          <div className="mt-3 divide-y divide-white/[0.05]">
            {trace ? (
              <>
                <TraceRow
                  label="Entities linked"
                  value={`${trace.retrieval.entities.length}`}
                  detail={trace.retrieval.entities
                    .slice(0, 3)
                    .map((entity) => entity.label)
                    .join(' · ')}
                  ms={trace.retrieval.timings.link}
                />
                <TraceRow
                  label="Passages retrieved"
                  value={`${trace.retrieval.chunks.length}`}
                  detail={`${trace.retrieval.stats.lexicalCandidates} lexical · ${trace.retrieval.stats.vectorCandidates} vector`}
                  ms={trace.retrieval.timings.chunks}
                />
                <TraceRow
                  label="Graph facts"
                  value={`${trace.retrieval.facts.length}`}
                  detail={`${trace.retrieval.subgraph.nodes.length} nodes · ${trace.retrieval.subgraph.edges.length} edges expanded`}
                  ms={trace.retrieval.timings.expand}
                />
                <TraceRow
                  label="Answer"
                  value={trace.answer.provider === 'llm' ? 'LLM' : 'extractive'}
                  detail={`${trace.answer.usedCitations.length} citations used`}
                  ms={trace.answer.latencyMs}
                />
              </>
            ) : traceError ? (
              <div className="px-4 py-6 text-[12.5px] text-rose-signal" style={{ color: '#ff9aa5' }}>
                {traceError}
              </div>
            ) : (
              <div className="px-4 py-6">
                <Loading label="Retrieving" />
              </div>
            )}
          </div>
          {trace ? (
            <div className="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.015] px-4 py-2.5">
              <span className="mono text-[10px] uppercase tracking-[0.1em] text-dim">
                {trace.backend} · {trace.answer.model}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate(`/ask?q=${encodeURIComponent(SAMPLE_QUESTION)}`)}
              >
                Open full trace →
              </button>
            </div>
          ) : null}
        </Panel>
      </div>

      {/* ── pipeline ─────────────────────────────────────────────────────── */}
      <div className="mt-12">
        <SectionLabel
          right={<span className="mono text-[10px] text-dim">one request · five stages</span>}
        >
          The retrieval pipeline
        </SectionLabel>
        <div className="grid gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06] md:grid-cols-2 xl:grid-cols-5">
          {PIPELINE.map((item) => (
            <div key={item.step} className="group bg-ink-850 p-4 transition-colors hover:bg-ink-800">
              <div className="flex items-center justify-between">
                <span className="mono text-[10px] tracking-[0.16em] text-dim">{item.step}</span>
                {trace ? (
                  <span className="num text-[10px] text-dim">
                    {readMetric(trace, item.metric)} ms
                  </span>
                ) : null}
              </div>
              <h3 className="mt-2.5 text-[13.5px] font-medium text-bone">{item.title}</h3>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-mute">{item.body}</p>
              <div className="mt-3 border-t border-white/[0.05] pt-2">
                <code className="mono text-[9.5px] leading-tight text-dim">{item.tech}</code>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── graph + questions ────────────────────────────────────────────── */}
      <div className="mt-10 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Panel flush className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
            <div>
              <span className="label">Supply network</span>
              <span className="ml-2 mono text-[10px] text-dim">
                {graph.data ? `${graph.data.nodes.length} nodes · ${graph.data.edges.length} edges` : 'loading'}
              </span>
            </div>
            <Link to="/graph" className="btn btn-ghost btn-sm">
              Open explorer →
            </Link>
          </div>
          <div className="graph-shell h-[330px] w-full">
            <div className="graph-grid" />
            {graph.data ? (
              <GraphView
                nodes={graph.data.nodes}
                edges={graph.data.edges}
                compact
                showLabels={false}
                fitPadding={28}
                onSelect={() => navigate('/graph')}
              />
            ) : (
              <Loading label="Loading graph" />
            )}
          </div>
          <div className="border-t border-white/[0.06] px-4 py-2.5">
            <Legend compact groups={previewGroups} />
          </div>
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel>
            <SectionLabel>Try a question</SectionLabel>
            <ul className="space-y-1">
              {(suggestions.data?.suggestions ?? []).slice(0, 4).map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    onClick={() => navigate(`/ask?q=${encodeURIComponent(question)}`)}
                    className="group flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-[12px] leading-snug text-bone-dim transition-colors hover:bg-white/[0.04] hover:text-bone"
                  >
                    <span className="mt-[3px] text-dim transition-colors group-hover:text-acid">→</span>
                    <span>{question}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <SectionLabel right={<span className="mono text-[10px] text-dim">v{health.data?.ontology.version}</span>}>
              Ontology coverage
            </SectionLabel>
            <div className="grid grid-cols-3 gap-3">
              <Stat value={health.data?.ontology.classes ?? '—'} label="classes" />
              <Stat value={health.data?.ontology.objectProperties ?? '—'} label="relations" />
              <Stat value={health.data?.ontology.datatypeProperties ?? '—'} label="attributes" />
            </div>
            <p className="mt-3 border-t border-white/[0.05] pt-2.5 text-[11.5px] leading-relaxed text-mute">
              Domain and range are enforced at load time: an edge that violates the ontology
              fails the seed instead of corrupting the graph.
            </p>
          </Panel>
        </div>
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
        <span className="mono text-[10px] uppercase tracking-[0.12em] text-dim">
          React · Neo4j · OWL · Fastify
        </span>
        <span className="text-[11px] text-dim">
          Demo dataset: Helios Motion GmbH — 146 entities, 16 documents.
        </span>
      </footer>
    </div>
  );
}

function readMetric(trace: AskPayload, metric: string): number {
  switch (metric) {
    case 'link':
      return trace.retrieval.timings.link;
    case 'chunks':
      return trace.retrieval.timings.chunks;
    case 'expand':
      return trace.retrieval.timings.expand;
    case 'facts':
      return trace.retrieval.timings.total;
    default:
      return trace.totalMs;
  }
}

function TraceRow({
  label,
  value,
  detail,
  ms,
}: {
  label: string;
  value: string;
  detail?: string;
  ms: number;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="w-[112px] shrink-0 text-[11.5px] text-mute">{label}</span>
      <span className="num w-[74px] shrink-0 truncate text-[12.5px] text-bone">{value}</span>
      <span className="min-w-0 flex-1 truncate text-[10.5px] text-dim">{detail}</span>
      <span className="num shrink-0 text-[10px] text-dim">{ms}ms</span>
    </div>
  );
}
