import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type AskPayload, type Citation } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useDomain } from '../lib/domain';
import { GROUP_COLORS, docTypeLabel, formatDate } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, Loading, SectionLabel } from '../components/ui';

interface Turn {
  id: number;
  question: string;
  payload?: AskPayload;
  error?: string;
}

type TraceTab = 'entities' | 'passages' | 'facts' | 'graph';

export function Console() {
  const domain = useDomain();
  const [params, setParams] = useSearchParams();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<TraceTab>('passages');
  const [selectedTurn, setSelectedTurn] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const suggestions = useAsync(() => api.suggestions(), []);
  const counter = useRef(0);

  const submit = useCallback(async (question: string) => {
    const text = question.trim();
    if (!text) return;
    const id = ++counter.current;
    setBusy(true);
    setTurns((previous) => [...previous, { id, question: text }]);
    setSelectedTurn(id);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 999999, behavior: 'smooth' }));
    try {
      const payload = await api.ask(text);
      setTurns((previous) => previous.map((turn) => (turn.id === id ? { ...turn, payload } : turn)));
    } catch (error) {
      setTurns((previous) =>
        previous.map((turn) => (turn.id === id ? { ...turn, error: (error as Error).message } : turn)),
      );
    } finally {
      setBusy(false);
    }
  }, []);

  // Deep link: /ask?q=…
  useEffect(() => {
    const question = params.get('q');
    if (!question) return;
    setParams({}, { replace: true });
    void submit(question);
  }, [params, setParams, submit]);

  const current = turns.find((turn) => turn.id === selectedTurn) ?? turns[turns.length - 1];
  const payload = current?.payload;

  const onCite = (citationId: string) => {
    setActiveTab(citationId.startsWith('F') ? 'facts' : 'passages');
    setTimeout(() => {
      document.getElementById(`cite-${citationId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
  };

  return (
    <div className="flex h-full min-h-0 flex-col xl:flex-row">
      {/* ── conversation ──────────────────────────────────────────────────── */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-white/[0.06] xl:border-b-0 xl:border-r">
        <div className="flex-1 overflow-y-auto" ref={scrollRef}>
          <div className="mx-auto max-w-[720px] px-4 py-6 md:px-7">
            {turns.length === 0 ? (
              <div className="rise">
                <div className="label mb-2">Ask</div>
                <h2 className="display max-w-[22ch] text-[28px] leading-[1.12] text-bone">
                  Interrogate the supply chain
                </h2>
                <p className="mt-2.5 max-w-[52ch] text-[13px] leading-relaxed text-bone-dim">
                  Questions run through the full pipeline: entity linking, hybrid passage retrieval,
                  two-hop graph expansion and cited answer composition. The trace on the right shows
                  every stage.
                </p>
                <div className="mt-6 grid gap-1.5">
                  {(suggestions.data?.suggestions ?? []).slice(0, 5).map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => void submit(question)}
                      className="group flex items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2.5 text-left transition-colors hover:border-white/[0.12] hover:bg-white/[0.035]"
                    >
                      <span className="mt-[2px] text-[11px] text-dim group-hover:text-acid" style={{ color: undefined }}>
                        ↗
                      </span>
                      <span className="text-[12.5px] leading-snug text-bone-dim group-hover:text-bone">
                        {question}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {turns.map((turn) => (
              <div key={turn.id} className="mb-8">
                <button
                  type="button"
                  onClick={() => setSelectedTurn(turn.id)}
                  className={`mb-3 block w-full text-left text-[14px] leading-snug ${
                    current?.id === turn.id ? 'text-bone' : 'text-bone-dim hover:text-bone'
                  }`}
                >
                  <span className="mono mr-2 text-[10px] text-dim">Q</span>
                  {turn.question}
                </button>

                {turn.error ? (
                  <div className="rounded-lg border px-3 py-2.5 text-[12.5px]" style={{ borderColor: 'rgba(255,125,138,.35)', color: '#ffb3ba' }}>
                    {turn.error}
                  </div>
                ) : !turn.payload ? (
                  <Loading label="Retrieving and composing" />
                ) : (
                  <div className="rise">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <Chip tone={turn.payload.answer.provider === 'llm' ? 'acid' : 'default'}>
                        {turn.payload.answer.provider === 'llm' ? turn.payload.answer.model : 'extractive'}
                      </Chip>
                      <Chip>{turn.payload.totalMs} ms</Chip>
                      <Chip>{turn.payload.retrieval.facts.length} facts</Chip>
                      <Chip>{turn.payload.retrieval.chunks.length} passages</Chip>
                      {turn.payload.answer.grounded ? (
                        <Chip tone="mint" dot>
                          grounded
                        </Chip>
                      ) : (
                        <Chip tone="rose">no evidence</Chip>
                      )}
                      <button
                        type="button"
                        className="mono ml-auto text-[10px] text-dim hover:text-bone-dim"
                        onClick={() => setActiveTab('passages')}
                      >
                        inspect trace →
                      </button>
                    </div>
                    <AnswerBody text={turn.payload.answer.text} onCite={onCite} />
                    {turn.payload.answer.note ? (
                      <p className="mt-3 border-l-2 pl-2.5 text-[11px] leading-relaxed text-dim" style={{ borderColor: 'rgba(255,255,255,.1)' }}>
                        {turn.payload.answer.note}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-white/[0.06] bg-ink-950/70 p-3 backdrop-blur">
          <form
            className="mx-auto flex max-w-[720px] items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(input);
              setInput('');
            }}
          >
            <textarea
              className="field !h-auto min-h-[42px] resize-none py-2.5"
              rows={1}
              placeholder={domain.copy.askPlaceholder}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void submit(input);
                  setInput('');
                }
              }}
            />
            <button type="submit" className="btn btn-primary h-[42px] px-4" disabled={busy || !input.trim()}>
              {busy ? 'Asking…' : 'Ask'}
            </button>
          </form>
          <p className="mx-auto mt-1.5 max-w-[720px] font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim">
            enter to send · shift+enter for a new line
          </p>
        </div>
      </div>

      {/* ── trace ─────────────────────────────────────────────────────────── */}
      <aside className="flex w-full shrink-0 flex-col bg-ink-900/40 xl:w-[440px]">
        <div className="flex items-center gap-1 border-b border-white/[0.06] px-2.5 py-2">
          {(
            [
              ['passages', 'Passages'],
              ['entities', 'Entities'],
              ['facts', 'Facts'],
              ['graph', 'Subgraph'],
            ] as Array<[TraceTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-md px-2.5 py-1 text-[11.5px] transition-colors ${
                activeTab === tab ? 'bg-white/[0.07] text-bone' : 'text-mute hover:text-bone-dim'
              }`}
            >
              {label}
              {payload ? (
                <span className="num ml-1.5 text-[10px] text-dim">
                  {tab === 'passages'
                    ? payload.retrieval.chunks.length
                    : tab === 'entities'
                      ? payload.retrieval.entities.length
                      : tab === 'facts'
                        ? payload.retrieval.facts.length
                        : payload.retrieval.subgraph.nodes.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {payload ? <TimingBar payload={payload} /> : null}

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {!payload ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <div className="label">Retrieval trace</div>
              <p className="text-[12px] leading-relaxed text-mute">
                Ask a question to see the entities that were linked, the passages that were
                retrieved and the graph facts that grounded the answer.
              </p>
            </div>
          ) : activeTab === 'passages' ? (
            <Passages payload={payload} />
          ) : activeTab === 'entities' ? (
            <Entities payload={payload} />
          ) : activeTab === 'facts' ? (
            <Facts payload={payload} />
          ) : (
            <div className="graph-shell h-[420px] overflow-hidden rounded-lg border border-white/[0.07]">
              <div className="graph-grid" />
              <GraphView
                nodes={payload.retrieval.subgraph.nodes}
                edges={payload.retrieval.subgraph.edges}
                highlightIds={payload.retrieval.entities.map((entity) => entity.id)}
                layout="fcose"
                compact
                fitPadding={26}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function TimingBar({ payload }: { payload: AskPayload }) {
  const { link, chunks, expand } = payload.retrieval.timings;
  const answer = payload.answer.latencyMs;
  const total = Math.max(1, link + chunks + expand + answer);
  const segments = [
    { label: 'link', value: link, color: '#69c8ff' },
    { label: 'retrieve', value: chunks, color: '#7de2a8' },
    { label: 'expand', value: expand, color: '#ffc94d' },
    { label: 'answer', value: answer, color: '#d8ff3e' },
  ];
  return (
    <div className="border-b border-white/[0.06] px-3 py-2.5">
      <div className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full">
        {segments.map((segment) => (
          <div
            key={segment.label}
            title={`${segment.label}: ${segment.value} ms`}
            style={{ width: `${(segment.value / total) * 100}%`, background: segment.color, minWidth: 2 }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        {segments.map((segment) => (
          <span key={segment.label} className="mono text-[9.5px] text-dim">
            <span style={{ color: segment.color }}>■</span> {segment.label} {segment.value}ms
          </span>
        ))}
      </div>
    </div>
  );
}

function Passages({ payload }: { payload: AskPayload }) {
  return (
    <div className="space-y-2">
      {payload.retrieval.chunks.map((chunk, index) => {
        const ref = `D${index + 1}`;
        const used = payload.answer.usedCitations.includes(ref);
        return (
          <article
            key={chunk.id}
            id={`cite-${ref}`}
            className="rounded-lg border border-white/[0.06] bg-white/[0.015] p-2.5 transition-colors"
            style={used ? { borderColor: 'rgba(216,255,62,.28)' } : undefined}
          >
            <div className="flex items-start gap-2">
              <span className={`cite ${used ? '' : 'opacity-50'}`}>{ref}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11.5px] leading-snug text-bone-dim">{chunk.heading}</div>
                <div className="mt-0.5 truncate text-[10px] text-dim">{chunk.docTitle}</div>
              </div>
              <span className="num shrink-0 text-[9.5px] text-dim">{chunk.score.toFixed(3)}</span>
            </div>
            <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-mute">{chunk.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <span className="chip !h-[18px] !text-[9px]">{docTypeLabel(chunk.docType)}</span>
              <span className="mono text-[9px] text-dim">{formatDate(chunk.date)}</span>
              <span className="ml-auto flex items-center gap-1">
                {chunk.ranks.lexical ? <RankBadge label="lex" value={chunk.ranks.lexical} color="#7de2a8" /> : null}
                {chunk.ranks.vector ? <RankBadge label="vec" value={chunk.ranks.vector} color="#69c8ff" /> : null}
                {chunk.ranks.coverage ? <RankBadge label="cov" value={chunk.ranks.coverage} color="#ffc94d" /> : null}
                {chunk.ranks.mention ? <RankBadge label="ent" value={chunk.ranks.mention} color="#b69cff" /> : null}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RankBadge({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="mono flex items-center gap-1 rounded-[4px] border border-white/[0.07] px-1 py-[1px] text-[8.5px] text-dim">
      <span style={{ color }}>•</span>
      {label}
      <span className="text-bone-dim">{value}</span>
    </span>
  );
}

function Entities({ payload }: { payload: AskPayload }) {
  const max = Math.max(...payload.retrieval.entities.map((entity) => entity.score), 0.001);
  const routeLabel: Record<string, string> = {
    alias: 'alias match',
    fulltext: 'full-text',
    'chunk-mention': 'via passage',
    expansion: 'expansion',
  };
  return (
    <div className="space-y-1.5">
      {payload.retrieval.entities.map((entity) => (
        <Link
          key={entity.id}
          to={`/graph?node=${encodeURIComponent(entity.id)}`}
          className="block rounded-lg border border-white/[0.06] bg-white/[0.015] px-2.5 py-2 transition-colors hover:border-white/[0.14] hover:bg-white/[0.035]"
        >
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: GROUP_COLORS[entity.group] }} />
            <span className="min-w-0 flex-1 truncate text-[12px] text-bone-dim">{entity.label}</span>
            <span className="mono shrink-0 text-[9px] uppercase tracking-[0.06em] text-dim">
              {routeLabel[entity.via] ?? entity.via}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="label !text-[8.5px]">{entity.classLabel}</span>
            <div className="ml-auto h-1 w-[52px] overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-acid" style={{ width: `${(entity.score / max) * 100}%`, background: 'var(--acid)' }} />
            </div>
            <span className="num text-[9.5px] text-dim">{entity.score.toFixed(2)}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Facts({ payload }: { payload: AskPayload }) {
  return (
    <div className="space-y-1">
      {payload.retrieval.facts.map((fact) => {
        const used = payload.answer.usedCitations.includes(fact.ref);
        return (
          <div
            key={fact.ref}
            id={`cite-${fact.ref}`}
            className="flex items-start gap-2 rounded-md border border-transparent px-1.5 py-1.5 hover:bg-white/[0.025]"
            style={used ? { borderColor: 'rgba(216,255,62,.2)', background: 'rgba(216,255,62,.03)' } : undefined}
          >
            <span className={`cite shrink-0 ${used ? '' : 'opacity-40'}`}>{fact.ref}</span>
            <div className="min-w-0 flex-1 text-[11.5px] leading-snug">
              <span className="text-bone-dim">{fact.subject.label}</span>
              <span className="mono mx-1.5 text-[9px] uppercase tracking-[0.04em] text-dim">
                {fact.predicateLabel}
              </span>
              <span className="text-bone-dim">{fact.object.label}</span>
              <div className="mono mt-0.5 text-[8.5px] uppercase tracking-[0.08em] text-dim">
                {fact.subject.classLabel} → {fact.object.classLabel}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Renders the constrained markdown the answer composer emits. */
function AnswerBody({ text, onCite }: { text: string; onCite: (id: string) => void }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="prose-answer">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <p key={index} className="mb-1.5 mt-4 first:mt-0">
              <span className="label !text-[9.5px] !text-bone-dim">{block.text}</span>
            </p>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={index}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item, onCite)}</li>
              ))}
            </ul>
          );
        }
        return <p key={index}>{renderInline(block.text ?? '', onCite)}</p>;
      })}
    </div>
  );
}

type Block =
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'paragraph'; text: string };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.split('\n');
  let list: string[] = [];

  const flush = () => {
    if (list.length) {
      blocks.push({ type: 'list', items: list });
      list = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (/^\*\*[^*]+\*\*$/.test(line)) {
      flush();
      blocks.push({ type: 'heading', text: line.replace(/\*\*/g, '') });
      continue;
    }
    if (line.startsWith('- ')) {
      list.push(line.slice(2));
      continue;
    }
    flush();
    blocks.push({ type: 'paragraph', text: line });
  }
  flush();
  return blocks;
}

function renderInline(text: string, onCite: (id: string) => void): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[FD]\d+\])/g).filter((part) => part !== '');
  return parts.map((part, index) => {
    const citation = /^\[([FD]\d+)\]$/.exec(part);
    if (citation) {
      const id = citation[1]!;
      return (
        <CitationChip key={index} id={id} onClick={() => onCite(id)} />
      );
    }
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return <strong key={index}>{part.replace(/\*\*/g, '')}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
}

function CitationChip({ id, onClick }: { id: string; onClick: () => void }) {
  const isFact = id.startsWith('F');
  return (
    <button type="button" className={`cite ${isFact ? '' : 'cite-chunk'}`} onClick={onClick} title={isFact ? 'Graph fact' : 'Document passage'}>
      {id}
    </button>
  );
}

export type { Citation };
