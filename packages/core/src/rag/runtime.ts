import type { GraphNode } from '@supplygraph/ontology';
import { buildAliasIndex } from '../graph/dataset.js';
import { activeDomain } from '../domains.js';
import { createEmbedder, type Embedder } from './embeddings.js';
import { prepareCorpus } from './indexing.js';
import { MemoryStore } from '../store/memory.js';
import { Neo4jStore, neo4jConfigFromEnv } from '../store/neo4j.js';
import type { GraphStore, NodeDTO } from '../store/types.js';

export type BackendMode = 'auto' | 'neo4j' | 'memory';

export interface Runtime {
  store: GraphStore;
  embedder: Embedder;
  backend: 'neo4j' | 'memory';
  /** Set when `auto` fell back from Neo4j to the in-process store. */
  warning?: string;
}

let cached: Promise<Runtime> | undefined;
const aliasCache = new WeakMap<Runtime, Promise<Map<string, string>>>();

function toGraphNode(node: NodeDTO): GraphNode {
  return { id: node.id, type: node.type, label: node.label, props: node.props, description: node.description };
}

export async function buildRuntime(mode: BackendMode = 'auto'): Promise<Runtime> {
  const embedder = createEmbedder();

  if (mode === 'memory') {
    const { bundle } = await prepareCorpus(embedder);
    return { store: new MemoryStore(bundle), embedder, backend: 'memory' };
  }

  const store = new Neo4jStore(neo4jConfigFromEnv());
  try {
    await store.init();
    return { store, embedder, backend: 'neo4j' };
  } catch (error) {
    await store.close().catch(() => undefined);
    if (mode === 'neo4j') throw error;
    const { bundle } = await prepareCorpus(embedder);
    return {
      store: new MemoryStore(bundle),
      embedder,
      backend: 'memory',
      warning: `Neo4j unreachable (${(error as Error).message.split('\n')[0]}). Serving the in-process store instead.`,
    };
  }
}

export async function getRuntime(): Promise<Runtime> {
  if (!cached) {
    const mode = (process.env.GRAPH_BACKEND as BackendMode | undefined) ?? 'auto';
    cached = buildRuntime(mode).catch((error) => {
      cached = undefined;
      throw error;
    });
  }
  return cached;
}

export async function resetRuntime(): Promise<void> {
  if (!cached) return;
  const runtime = await cached.catch(() => undefined);
  await runtime?.store.close().catch(() => undefined);
  cached = undefined;
}

/** Alias table for query-time entity linking, cached per runtime. */
export async function getAliasIndex(runtime: Runtime): Promise<Map<string, string>> {
  let promise = aliasCache.get(runtime);
  if (!promise) {
    promise = (async () => {
      const nodes = await runtime.store.listAllEntities();
      return buildAliasIndex(nodes.map(toGraphNode), new Set(activeDomain().aliasTokenClasses));
    })();
    aliasCache.set(runtime, promise);
  }
  return promise;
}
