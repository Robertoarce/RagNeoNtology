/** Deterministic, dependency-free text utilities shared by both stores. */

export const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'by', 'for', 'from', 'has', 'have', 'how', 'i',
  'if', 'in', 'into', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'their', 'then', 'there',
  'these', 'they', 'this', 'to', 'was', 'were', 'what', 'when', 'where', 'which', 'who', 'why',
  'will', 'with', 'we', 'our', 'you', 'your', 'can', 'do', 'does', 'did', 'should', 'would', 'could',
  'about', 'any', 'all', 'not', 'no', 'so', 'than', 'too', 'very', 'just', 'also', 'more', 'most',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Tiny stemmer: enough to align "suppliers"/"supplier", "delivery"/"delivered". */
export function stem(token: string): string {
  let t = token;
  if (t.length > 5 && t.endsWith('ies')) return `${t.slice(0, -3)}y`;
  if (t.length > 4 && t.endsWith('ing')) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith('ed')) t = t.slice(0, -2);
  else if (t.length > 4 && t.endsWith('es')) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);
  return t;
}

export interface Bm25Doc {
  id: string;
  text: string;
}

/**
 * A compact BM25 implementation. The dataset is small (a few hundred nodes and
 * roughly a hundred chunks) so an in-process index is faster and more
 * predictable than delegating lexical ranking to the database.
 */
export class Bm25Index {
  private readonly docs: Array<{ id: string; tokens: string[] }> = [];
  private readonly df = new Map<string, number>();
  private readonly avgLen: number;

  constructor(docs: Bm25Doc[]) {
    let total = 0;
    for (const doc of docs) {
      const tokens = tokenize(doc.text).map(stem);
      this.docs.push({ id: doc.id, tokens });
      total += tokens.length;
      for (const token of new Set(tokens)) this.df.set(token, (this.df.get(token) ?? 0) + 1);
    }
    this.avgLen = this.docs.length ? total / this.docs.length : 0;
  }

  get size(): number {
    return this.docs.length;
  }

  search(query: string, limit = 20, k1 = 1.4, b = 0.72): Array<{ id: string; score: number }> {
    const terms = [...new Set(tokenize(query).map(stem))];
    if (!terms.length) return [];
    const N = this.docs.length || 1;
    const results: Array<{ id: string; score: number }> = [];

    for (const doc of this.docs) {
      const freqs = new Map<string, number>();
      for (const token of doc.tokens) freqs.set(token, (freqs.get(token) ?? 0) + 1);
      let score = 0;
      for (const term of terms) {
        const tf = freqs.get(term) ?? 0;
        if (!tf) continue;
        const df = this.df.get(term) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const denom = tf + k1 * (1 - b + (b * doc.tokens.length) / (this.avgLen || 1));
        score += idf * ((tf * (k1 + 1)) / (denom || 1));
      }
      if (score > 0) results.push({ id: doc.id, score });
    }
    return results.sort((a, b2) => b2.score - a.score).slice(0, limit);
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Escapes a user question for a Lucene-backed Neo4j full-text index. Special
 * characters are stripped and the terms are OR-ed so a natural-language
 * question never throws a syntax error.
 */
export function toLuceneQuery(query: string): string {
  const terms = tokenize(query).filter((t) => t.length > 2).slice(0, 12);
  if (!terms.length) return '';
  return terms.map((t) => `${t}~0.8`).join(' OR ');
}

/** Reciprocal rank fusion, the usual way to merge lexical and vector hits. */
export function rrfFuse(
  lists: Array<Array<{ id: string; score: number }>>,
  k = 60,
): Array<{ id: string; score: number; contributions: number[] }> {
  const acc = new Map<string, { score: number; contributions: number[] }>();
  lists.forEach((list, listIndex) => {
    list.forEach((hit, rank) => {
      const entry = acc.get(hit.id) ?? { score: 0, contributions: new Array(lists.length).fill(0) };
      const gain = 1 / (k + rank + 1);
      entry.score += gain;
      entry.contributions[listIndex] = (entry.contributions[listIndex] ?? 0) + gain;
      acc.set(hit.id, entry);
    });
  });
  return [...acc.entries()]
    .map(([id, value]) => ({ id, score: value.score, contributions: value.contributions }))
    .sort((a, b) => b.score - a.score);
}

export interface FusionSource {
  hits: Array<{ id: string; score: number }>;
  weight: number;
  /** `max` normalises by the best score; `rank` applies reciprocal-rank decay. */
  mode?: 'max' | 'rank';
}

/**
 * Weighted score fusion. Unlike plain RRF it keeps the magnitude of a strong
 * lexical hit, which matters here: a passage that exactly contains the clause
 * being asked about should beat a passage that merely shares vocabulary.
 */
export function scoreFuse(sources: FusionSource[]): Array<{ id: string; score: number; contributions: number[] }> {
  const acc = new Map<string, { score: number; contributions: number[] }>();
  sources.forEach((source, index) => {
    const max = source.hits.reduce((best, hit) => Math.max(best, hit.score), 0) || 1;
    source.hits.forEach((hit, rank) => {
      const normalized =
        source.mode === 'rank' ? 1 / (1 + rank * 0.12) : Math.max(0, hit.score) / max;
      const gain = source.weight * normalized;
      const entry = acc.get(hit.id) ?? { score: 0, contributions: new Array(sources.length).fill(0) };
      entry.score += gain;
      entry.contributions[index] = (entry.contributions[index] ?? 0) + gain;
      acc.set(hit.id, entry);
    });
  });
  return [...acc.entries()]
    .map(([id, value]) => ({ id, score: value.score, contributions: value.contributions }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Weighted RRF: lexical evidence is the most reliable signal with a small
 * corpus, then dense similarity, then graph adjacency.
 */
export function weightedFuse(
  sources: Array<{ hits: Array<{ id: string; score: number }>; weight: number }>,
  k = 60,
): Array<{ id: string; score: number; contributions: number[] }> {
  const acc = new Map<string, { score: number; contributions: number[] }>();
  sources.forEach((source, listIndex) => {
    source.hits.forEach((hit, rank) => {
      const entry = acc.get(hit.id) ?? { score: 0, contributions: new Array(sources.length).fill(0) };
      const gain = source.weight / (k + rank + 1);
      entry.score += gain;
      entry.contributions[listIndex] = (entry.contributions[listIndex] ?? 0) + gain;
      acc.set(hit.id, entry);
    });
  });
  return [...acc.entries()]
    .map(([id, value]) => ({ id, score: value.score, contributions: value.contributions }))
    .sort((a, b) => b.score - a.score);
}
