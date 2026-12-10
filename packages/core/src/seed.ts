import { createEmbedder } from './rag/embeddings.js';
import { prepareCorpus } from './rag/indexing.js';
import { Neo4jStore, neo4jConfigFromEnv } from './store/neo4j.js';

/**
 * Rebuild the Neo4j database from the source modules.
 *
 * Idempotent: the graph is dropped and recreated, so running it twice leaves the
 * same state. Embeddings are recomputed with whatever embedder is configured.
 */
export async function runSeed(options: { verbose?: boolean } = {}): Promise<void> {
  const config = neo4jConfigFromEnv();
  const embedder = createEmbedder();
  const log = (message: string) => {
    if (options.verbose !== false) console.log(message);
  };

  log(`[seed] embedder: ${embedder.name} (${embedder.dimensions} dims)`);
  const started = Date.now();
  const { dataset, bundle } = await prepareCorpus(embedder);

  const warnings = dataset.issues.filter((issue) => issue.severity === 'warning');
  if (warnings.length) {
    log(`[seed] ${warnings.length} ontology warning(s) — first: ${warnings[0]!.message}`);
  }
  log(
    `[seed] dataset: ${dataset.nodes.length} nodes, ${dataset.edges.length} edges, ${dataset.chunks.length} chunks, ${bundle.mentions.size} chunks with mentions`,
  );

  const store = new Neo4jStore(config);
  try {
    log(`[seed] connecting to ${config.uri} (database ${config.database})`);
    await store.init();
    const result = await store.applySeed(bundle);
    log(`[seed] wrote ${result.nodes} nodes, ${result.edges} relationships, ${result.mentions} mentions`);

    log('[seed] waiting for indexes to come online…');
    const indexes = await store.waitForIndexes();
    log(`[seed] indexes online: ${indexes.map((index) => index.name).join(', ')}`);

    const stats = await store.stats();
    log(
      `[seed] done in ${((Date.now() - started) / 1000).toFixed(1)}s — ${stats.nodes} entities, ${stats.edges} relationships, ${stats.documents} documents, ${stats.chunks} chunks`,
    );
  } finally {
    await store.close();
  }
}
