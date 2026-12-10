import { OBJECT_PROPERTY_BY_ID } from '@supplygraph/ontology';
import { findMentions } from '../graph/dataset.js';
import { REL_LABELS, REL_WEIGHTS } from '../graph/labels.js';
import type { ChunkDTO, GraphStore, NodeDTO, SubgraphDTO } from '../store/types.js';
import { scoreFuse, stem, tokenize } from '../store/text.js';
import { getAliasIndex, type Runtime } from './runtime.js';
import { documentClassIds } from '../domains.js';

export interface Fact {
  ref: string;
  subject: NodeDTO;
  predicate: string;
  predicateLabel: string;
  object: NodeDTO;
  weight: number;
  derived?: boolean;
}

export interface ScoredChunk extends ChunkDTO {
  score: number;
  ranks: { vector?: number; lexical?: number; mention?: number; coverage?: number };
}

export type LinkRoute = 'alias' | 'fulltext' | 'chunk-mention' | 'expansion';

export interface LinkedEntity {
  node: NodeDTO;
  score: number;
  via: LinkRoute;
}

export interface RetrievalResult {
  question: string;
  entities: LinkedEntity[];
  chunks: ScoredChunk[];
  subgraph: SubgraphDTO;
  facts: Fact[];
  /** Hops from the nearest seed entity, for every node in the subgraph. */
  distances: Record<string, number>;
  /** False when neither the graph nor the corpus actually matched the question. */
  grounded: boolean;
  timings: { link: number; chunks: number; expand: number; total: number };
  stats: {
    aliasMatches: number;
    fulltextMatches: number;
    vectorCandidates: number;
    lexicalCandidates: number;
    graphNodes: number;
    graphEdges: number;
  };
}

export interface RetrieveOptions {
  /** Number of document chunks kept for the context window. */
  topChunks?: number;
  /** Hops followed from the seed entities. */
  hops?: number;
  /** Maximum graph facts handed to the answer step. */
  maxFacts?: number;
  /** Upper bound on nodes pulled into the context subgraph. */
  maxNodes?: number;
}

const EXCLUDED_FROM_GRAPH = documentClassIds();

/**
 * Relations that answer a question rather than describe the world. A
 * substitution or an allergy is the point of the question; "this recipe uses
 * butter" is background. The bonus lifts them above structural edges.
 */
const ANSWER_RELATION_BONUS: Record<string, number> = {
  'bk:substituteFor': 1.4,
  'bk:containsAllergen': 1.1,
  'bk:allergicTo': 1.1,
  'bk:precedes': 0.5,
  'sg:affectsSupplier': 0.8,
  'sg:affectsItem': 0.8,
  'sg:mitigatedBy': 0.6,
};

function now(): number {
  return Number(process.hrtime.bigint() / 1_000_000n);
}

function normalizeHits<T extends { node: NodeDTO; score: number }>(hits: T[]): T[] {
  const max = hits.reduce((acc, hit) => Math.max(acc, hit.score), 0);
  if (max <= 0) return hits.map((hit) => ({ ...hit, score: 0 }));
  return hits.map((hit) => ({ ...hit, score: hit.score / max }));
}

function factKey(fact: Fact): string {
  return `${fact.subject.id}|${fact.predicate}|${fact.object.id}`;
}

/**
 * IDF-weighted query-term coverage over the candidate pool. A passage that
 * contains the rare terms of a question ("buffer", "porosity") wins over a
 * passage that merely repeats the common ones ("supplier", "AX-200").
 */
function coverageRanking(
  chunks: ChunkDTO[],
  question: string,
): Array<{ id: string; score: number; matched: number }> {
  const terms = [...new Set(tokenize(question).map(stem))].filter((term) => term.length > 2);
  if (!terms.length || !chunks.length) return [];

  const tokenSets = chunks.map(
    (chunk) => new Set(tokenize(`${chunk.heading} ${chunk.text}`).map(stem)),
  );
  const df = new Map<string, number>();
  for (const tokens of tokenSets) {
    for (const term of terms) {
      if (tokens.has(term)) df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  const idf = (term: string): number => Math.log(1 + chunks.length / (1 + (df.get(term) ?? 0)));
  const total = terms.reduce((acc, term) => acc + idf(term), 0) || 1;

  const scored = chunks.map((chunk, index) => {
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      if (!tokenSets[index]!.has(term)) continue;
      score += idf(term);
      matched += 1;
    }
    return { id: chunk.id, score: score / total, matched };
  });

  return scored.filter((hit) => hit.score > 0.06).sort((a, b) => b.score - a.score);
}

/** Human-readable one-liner for a fact, used by the context builder and the UI. */
export function renderFact(fact: Fact): string {
  const s = `${fact.subject.label} [${fact.subject.classLabel}]`;
  const o = `${fact.object.label} [${fact.object.classLabel}]`;
  return `${s} ${fact.predicateLabel} ${o}`;
}

/**
 * The retrieval pipeline. Five stages, each independently timed so the UI can
 * show where the milliseconds went:
 *
 *  1. entity linking      — alias matches + ontology-backed full-text search
 *  2. chunk retrieval     — dense + lexical search, fused with reciprocal rank
 *  3. callback            — entities mentioned by the best chunks join the seeds
 *  4. graph expansion     — k-hop traversal restricted to declared object properties
 *  5. fact selection      — the highest-weight triples become the grounded context
 */
export async function retrieve(
  runtime: Runtime,
  question: string,
  options: RetrieveOptions = {},
): Promise<RetrievalResult> {
  const store: GraphStore = runtime.store;
  const topChunks = options.topChunks ?? 8;
  const hops = Math.min(options.hops ?? 2, 3);
  const maxFacts = options.maxFacts ?? 48;
  const maxNodes = options.maxNodes ?? 110;

  const started = now();
  const timings = { link: 0, chunks: 0, expand: 0, total: 0 };

  // ── 1. entity linking ────────────────────────────────────────────────────
  const linkStart = now();
  const aliasIndex = await getAliasIndex(runtime);
  const aliasIds = findMentions(question, aliasIndex);
  const [aliasNodes, fulltextHits] = await Promise.all([
    store.getNodes(aliasIds),
    store.searchEntities(question, 10),
  ]);
  const normalizedFulltext = normalizeHits(fulltextHits);

  const entityScores = new Map<string, LinkedEntity>();
  for (const node of aliasNodes) entityScores.set(node.id, { node, score: 1, via: 'alias' });
  for (const hit of normalizedFulltext) {
    const existing = entityScores.get(hit.node.id);
    if (existing) {
      existing.score = Math.min(1, existing.score + 0.3 * hit.score);
      continue;
    }
    if (hit.score > 0.05) entityScores.set(hit.node.id, { node: hit.node, score: 0.55 + 0.45 * hit.score, via: 'fulltext' });
  }
  timings.link = now() - linkStart;

  // ── 2. chunk retrieval (dense + lexical, fused) ──────────────────────────
  const chunkStart = now();
  const [queryVector] = await runtime.embedder.embed([question]);
  const seedIds = [...entityScores.keys()];

  const [vectorHits, lexicalHits, mentionHits] = await Promise.all([
    queryVector ? store.vectorChunks(queryVector, 24) : Promise.resolve([]),
    store.fulltextChunks(question, 32),
    store.chunksMentioning(seedIds, 10),
  ]);

  // A local rare-term coverage pass: BM25 over the candidate pool, which
  // rewards a passage containing an unusual query term ("buffer") that the
  // Lucene OR-query and the hashed vectors both under-weight.
  const poolIds = [...new Set([...vectorHits, ...lexicalHits, ...mentionHits].map((hit) => hit.id))];
  const poolChunks = await store.getChunks(poolIds);
  const poolById = new Map(poolChunks.map((chunk) => [chunk.id, chunk]));
  const coverageHits = coverageRanking(poolChunks, question);

  const fused = scoreFuse([
    { hits: lexicalHits, weight: 1.15 },
    { hits: coverageHits, weight: 0.7 },
    { hits: vectorHits, weight: 0.3, mode: 'rank' },
    { hits: mentionHits, weight: 0.2, mode: 'rank' },
  ]).slice(0, topChunks);

  const chunkRows = fused
    .map((hit) => poolById.get(hit.id))
    .filter((chunk): chunk is NonNullable<typeof chunk> => !!chunk);
  const ranks = new Map<string, { vector?: number; lexical?: number; mention?: number; coverage?: number }>();
  vectorHits.forEach((hit, index) => {
    const entry = ranks.get(hit.id) ?? {};
    entry.vector = index + 1;
    ranks.set(hit.id, entry);
  });
  lexicalHits.forEach((hit, index) => {
    const entry = ranks.get(hit.id) ?? {};
    entry.lexical = index + 1;
    ranks.set(hit.id, entry);
  });
  mentionHits.forEach((hit, index) => {
    const entry = ranks.get(hit.id) ?? {};
    entry.mention = index + 1;
    ranks.set(hit.id, entry);
  });
  coverageHits.forEach((hit, index) => {
    const entry = ranks.get(hit.id) ?? {};
    entry.coverage = index + 1;
    ranks.set(hit.id, entry);
  });

  const scoreOf = new Map(fused.map((hit) => [hit.id, hit.score]));
  const chunks: ScoredChunk[] = chunkRows.map((chunk) => ({
    ...chunk,
    score: scoreOf.get(chunk.id) ?? 0,
    ranks: ranks.get(chunk.id) ?? {},
  }));
  timings.chunks = now() - chunkStart;

  // ── 3. callback: entities named inside the winning chunks ────────────────
  const mentioned = new Set<string>();
  for (const chunk of chunks.slice(0, 5)) {
    for (const mention of chunk.mentions) mentioned.add(mention.id);
  }
  const missing = [...mentioned].filter((id) => !entityScores.has(id)).slice(0, 12);
  if (missing.length) {
    const nodes = await store.getNodes(missing);
    for (const node of nodes) {
      if (entityScores.has(node.id)) continue;
      entityScores.set(node.id, { node, score: 0.45, via: 'chunk-mention' });
    }
  }

  const seeds = [...entityScores.values()].sort((a, b) => b.score - a.score).slice(0, 12);

  // ── 4. ontology-guided graph expansion ───────────────────────────────────
  const expandStart = now();
  const expanded = await store.neighbors(
    seeds.map((seed) => seed.node.id),
    { depth: hops, limit: maxNodes, excludeClasses: EXCLUDED_FROM_GRAPH },
  );
  timings.expand = now() - expandStart;

  const nodeMap = new Map<string, NodeDTO>();
  for (const node of expanded.nodes) nodeMap.set(node.id, node);
  for (const seed of seeds) nodeMap.set(seed.node.id, seed.node);

  // ── 5. fact selection ────────────────────────────────────────────────────
  const seedSet = new Set(seeds.map((seed) => seed.node.id));

  // Breadth-first hop distance from the seeds over the retrieved subgraph, so a
  // fact's rank can prefer evidence that sits close to what was asked about.
  const distances: Record<string, number> = {};
  const adjacency = new Map<string, string[]>();
  for (const edge of expanded.edges) {
    adjacency.set(edge.source, [...(adjacency.get(edge.source) ?? []), edge.target]);
    adjacency.set(edge.target, [...(adjacency.get(edge.target) ?? []), edge.source]);
  }
  let frontier = [...seedSet];
  for (const id of frontier) distances[id] = 0;
  for (let hop = 1; hop <= hops + 1 && frontier.length; hop += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbour of adjacency.get(id) ?? []) {
        if (distances[neighbour] !== undefined) continue;
        distances[neighbour] = hop;
        next.push(neighbour);
      }
    }
    frontier = next;
  }

  const facts: Fact[] = [];
  const seen = new Set<string>();

  const distanceOf = (id: string): number => distances[id] ?? hops + 2;

  const candidateFacts = expanded.edges
    .map((edge) => {
      const subject = nodeMap.get(edge.source);
      const object = nodeMap.get(edge.target);
      if (!subject || !object) return undefined;
      const weight = REL_WEIGHTS[edge.rel] ?? 0.4;
      const proximity = Math.min(distanceOf(subject.id), distanceOf(object.id));
      const fact: Fact = {
        ref: '',
        subject,
        predicate: edge.rel,
        predicateLabel: REL_LABELS[edge.rel] ?? edge.rel.replace('sg:', ''),
        object,
        weight,
        derived: OBJECT_PROPERTY_BY_ID.get(edge.rel)?.derived,
      };
      // Proximity dominates; a fact whose subject is the thing being asked
      // about outranks one that merely mentions a seed as its object.
      const rank =
        (2 - Math.min(proximity, 2)) * 2 +
        weight +
        (ANSWER_RELATION_BONUS[edge.rel] ?? 0) +
        (seedSet.has(subject.id) ? 0.6 : 0) +
        (seedSet.has(object.id) ? 0.4 : 0);
      return { fact, rank };
    })
    .filter((entry): entry is { fact: Fact; rank: number } => !!entry)
    .sort((a, b) => b.rank - a.rank);

  for (const { fact } of candidateFacts) {
    if (facts.length >= maxFacts) break;
    const key = factKey(fact);
    if (seen.has(key)) continue;
    seen.add(key);
    fact.ref = `F${facts.length + 1}`;
    facts.push(fact);
  }

  timings.total = now() - started;

  // Evidence gate. Dense search always returns *some* nearest neighbours, so a
  // retrieval only counts as grounded when an entity actually matched or a
  // passage genuinely contains the question's distinctive terms.
  // One incidental shared word is not evidence: require either two query terms
  // in the same passage, or one term that carries most of the query weight.
  const bestCoverage = coverageHits[0];
  const textEvidence = !!bestCoverage && (bestCoverage.matched >= 2 || bestCoverage.score >= 0.5);
  // Absolute, not normalised: `normalizeHits` always scales the best hit to
  // 1.0, so a fuzzy match on nothing would still pass a normalised threshold.
  const rawEntityScore = fulltextHits[0]?.score ?? 0;
  const entityEvidence = aliasIds.length > 0 || rawEntityScore >= 2;
  const grounded = textEvidence || entityEvidence;

  return {
    question,
    entities: seeds,
    chunks,
    subgraph: { nodes: [...nodeMap.values()], edges: expanded.edges },
    facts,
    distances,
    grounded,
    timings,
    stats: {
      aliasMatches: aliasIds.length,
      fulltextMatches: fulltextHits.length,
      vectorCandidates: vectorHits.length,
      lexicalCandidates: lexicalHits.length,
      graphNodes: nodeMap.size,
      graphEdges: expanded.edges.length,
    },
  };
}
