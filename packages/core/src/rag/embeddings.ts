import { stem, tokenize } from '../store/text.js';

export interface Embedder {
  readonly name: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

/**
 * Deterministic feature-hashing embedder.
 *
 * No model download, no API key, identical vectors on every machine — which is
 * what makes the demo reproducible offline. It captures lexical overlap
 * (including stemming and bigrams), not deep semantics; the retriever
 * compensates by fusing these vectors with BM25 and with graph expansion.
 * Swap in a hosted embedding model through OPENAI_API_KEY for semantic recall.
 */
export class LocalHashEmbedder implements Embedder {
  readonly name = 'local-feature-hash-v1';

  constructor(readonly dimensions = 384) {}

  private hash(token: string): number {
    // FNV-1a, 32 bit.
    let h = 0x811c9dc5;
    for (let i = 0; i < token.length; i += 1) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  /** Signed feature hashing keeps the expected inner product unbiased. */
  embedOne(text: string): number[] {
    const vector = new Array<number>(this.dimensions).fill(0);
    const tokens = tokenize(text).map(stem);
    const counts = new Map<string, number>();
    const bump = (feature: string, weight: number) => {
      counts.set(feature, (counts.get(feature) ?? 0) + weight);
    };

    tokens.forEach((token, index) => {
      bump(`t:${token}`, 1);
      if (index > 0) bump(`b:${tokens[index - 1]}_${token}`, 0.6);
    });

    for (const [feature, tf] of counts) {
      const h = this.hash(feature);
      const slot = h % this.dimensions;
      const sign = (h >>> 31) & 1 ? -1 : 1;
      vector[slot] = (vector[slot] ?? 0) + sign * (1 + Math.log(1 + tf));
    }

    let norm = 0;
    for (const value of vector) norm += value * value;
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < vector.length; i += 1) vector[i] = vector[i]! / norm;
    }
    return vector;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embedOne(text));
  }
}

/**
 * Any OpenAI-compatible `/embeddings` endpoint (OpenAI, Azure, Ollama, vLLM).
 * Enabled when OPENAI_API_KEY or OPENAI_BASE_URL is set.
 */
export class OpenAiEmbedder implements Embedder {
  readonly name: string;
  readonly dimensions: number;

  constructor(
    private readonly options: { baseUrl: string; apiKey: string; model: string; dimensions?: number },
  ) {
    this.name = `openai:${options.model}`;
    this.dimensions = options.dimensions ?? 1536;
  }

  async embed(texts: string[]): Promise<number[][]> {
    const response = await fetch(`${this.options.baseUrl.replace(/\/$/, '')}/embeddings`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.options.apiKey}`,
      },
      body: JSON.stringify({ model: this.options.model, input: texts }),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Embedding request failed (${response.status}): ${body.slice(0, 300)}`);
    }
    const payload = (await response.json()) as { data: Array<{ embedding: number[] }> };
    const vectors = payload.data.map((item) => item.embedding);
    if (vectors.length && vectors[0]!.length !== this.dimensions) {
      (this as { dimensions: number }).dimensions = vectors[0]!.length;
    }
    return vectors;
  }
}

export function createEmbedder(env: NodeJS.ProcessEnv = process.env): Embedder {
  const apiKey = env.OPENAI_API_KEY?.trim();
  const baseUrl = env.OPENAI_BASE_URL?.trim();
  if (apiKey && baseUrl !== 'disabled') {
    return new OpenAiEmbedder({
      baseUrl: baseUrl || 'https://api.openai.com/v1',
      apiKey,
      model: env.EMBEDDING_MODEL?.trim() || 'text-embedding-3-small',
    });
  }
  return new LocalHashEmbedder(Number(env.EMBEDDING_DIMENSIONS) || 384);
}
