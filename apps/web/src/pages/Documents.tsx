import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { docTypeLabel, formatDate } from '../lib/format';
import { Chip, EmptyState, ErrorState, Loading, SectionLabel } from '../components/ui';

export function Documents() {
  const documents = useAsync(() => api.documents(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  const list = useMemo(() => {
    const rows = documents.data?.documents ?? [];
    return rows.filter((doc) => {
      if (typeFilter && doc.docType !== typeFilter) return false;
      if (!filter) return true;
      const haystack = `${doc.title} ${doc.docType} ${doc.author}`.toLowerCase();
      return haystack.includes(filter.toLowerCase());
    });
  }, [documents.data, filter, typeFilter]);

  const active = selectedId ?? list[0]?.id ?? null;
  const detail = useAsync(
    () => (active ? api.document(active) : Promise.resolve(null)),
    [active],
  );

  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const doc of documents.data?.documents ?? []) {
      counts.set(doc.docType, (counts.get(doc.docType) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [documents.data]);

  if (documents.error) return <div className="p-6"><ErrorState error={documents.error} onRetry={documents.reload} /></div>;
  if (documents.loading) return <div className="p-6"><Loading label="Loading corpus" /></div>;

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <aside className="flex w-full shrink-0 flex-col border-b border-white/[0.06] lg:w-[320px] lg:border-b-0 lg:border-r">
        <div className="space-y-2 border-b border-white/[0.06] p-3">
          <input
            className="field !h-[32px] !text-[12px]"
            placeholder="Filter documents…"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setTypeFilter(null)}
              className={`chip !h-[20px] !text-[9px] ${!typeFilter ? 'chip-acid' : ''}`}
            >
              all {documents.data?.documents.length}
            </button>
            {types.map(([type, count]) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(typeFilter === type ? null : type)}
                className={`chip !h-[20px] !text-[9px] ${typeFilter === type ? 'chip-acid' : ''}`}
              >
                {docTypeLabel(type)} {count}
              </button>
            ))}
          </div>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-white/[0.04] overflow-y-auto">
          {list.map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                onClick={() => setSelectedId(doc.id)}
                className={`block w-full px-3.5 py-2.5 text-left transition-colors ${
                  active === doc.id ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="mono text-[9px] uppercase tracking-[0.08em] text-dim">
                    {docTypeLabel(doc.docType)}
                  </span>
                  <span className="mono ml-auto text-[9px] text-dim">{formatDate(doc.date)}</span>
                </div>
                <div className={`mt-1 text-[12px] leading-snug ${active === doc.id ? 'text-bone' : 'text-bone-dim'}`}>
                  {doc.title}
                </div>
                <div className="mono mt-0.5 text-[9px] text-dim">
                  {doc.chunkCount} passages · {doc.entityIds.length} linked entities
                </div>
              </button>
            </li>
          ))}
          {!list.length ? (
            <li>
              <EmptyState title="No documents match" body="Clear the filter or the type chip." />
            </li>
          ) : null}
        </ul>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        {detail.loading ? (
          <div className="p-6"><Loading label="Opening document" /></div>
        ) : detail.error ? (
          <div className="p-6"><ErrorState error={detail.error} /></div>
        ) : detail.data ? (
          <article className="mx-auto max-w-[760px] px-5 py-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tone="acid">{docTypeLabel(detail.data.document.docType)}</Chip>
              <Chip>{formatDate(detail.data.document.date)}</Chip>
              <Chip>{detail.data.document.chunkCount} passages</Chip>
              <span className="mono ml-auto text-[10px] text-dim">{detail.data.document.id}</span>
            </div>
            <h2 className="display mt-3 text-[24px] leading-tight text-bone">{detail.data.document.title}</h2>
            <p className="mt-1 text-[12px] text-mute">
              {detail.data.document.author} · indexed into the retrieval corpus with chunk-level
              entity links
            </p>

            <div className="mt-5 space-y-4">
              {detail.data.chunks.map((chunk) => (
                <section key={chunk.id} id={chunk.id} className="rounded-lg border border-white/[0.06] bg-white/[0.015] p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="mono text-[9px] text-dim">§{chunk.orderIndex}</span>
                    <h3 className="text-[12.5px] font-medium text-bone">{chunk.heading}</h3>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-bone-dim">{chunk.text}</p>
                  {chunk.mentions.length ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-white/[0.05] pt-2">
                      <span className="label !text-[8.5px] mr-1">mentions</span>
                      {chunk.mentions.map((mention) => (
                        <span key={mention.id} className="chip !h-[17px] !text-[8.5px]" title={mention.id}>
                          {mention.label}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>

            <div className="mt-6 border-t border-white/[0.06] pt-3">
              <SectionLabel>How this document is used</SectionLabel>
              <p className="text-[11.5px] leading-relaxed text-mute">
                Each passage is embedded and indexed. Its entity links are what let a text hit pull
                the matching subgraph into the answer, and what lets a graph hit surface this
                document as evidence.
              </p>
            </div>
          </article>
        ) : (
          <EmptyState title="Select a document" />
        )}
      </div>
    </div>
  );
}
