import { CLASS_BY_ID } from '@supplygraph/ontology';
import type { GraphNode } from '@supplygraph/ontology';
import { labelsForClass } from '../graph/ids.js';
import { activeDomain, documentChunkClass, documentClass } from '../domains.js';
import { buildAliasIndex, buildDataset, chunkSearchText, findMentions, type BuiltDataset } from '../graph/dataset.js';
import type { SeedBundle } from '../store/memory.js';
import type { Embedder } from './embeddings.js';

export interface PreparedCorpus {
  dataset: BuiltDataset;
  bundle: SeedBundle;
}

/**
 * Turn the source modules + document corpus into everything both backends need:
 * validated graph, chunks, entity mentions and chunk embeddings.
 */
export async function prepareCorpus(embedder: Embedder): Promise<PreparedCorpus> {
  const dataset = buildDataset();
  const errors = dataset.issues.filter((issue) => issue.severity === 'error');
  if (errors.length) {
    const preview = errors.slice(0, 8).map((issue) => `  - ${issue.subject}: ${issue.message}`).join('\n');
    throw new Error(`Ontology validation failed with ${errors.length} error(s):\n${preview}`);
  }

  const documentTypes = new Set([documentClass(), documentChunkClass()]);
  const entityNodes = dataset.nodes.filter((node) => !documentTypes.has(node.type));
  const aliasIndex = buildAliasIndex(entityNodes, new Set(activeDomain().aliasTokenClasses));

  const mentions = new Map<string, string[]>();
  for (const chunk of dataset.chunks) {
    mentions.set(chunk.id, findMentions(chunkSearchText(chunk), aliasIndex));
  }

  const texts = dataset.chunks.map((chunk) => chunkSearchText(chunk));
  const vectors = await embedder.embed(texts);
  const embeddings = new Map<string, number[]>();
  dataset.chunks.forEach((chunk, index) => {
    embeddings.set(chunk.id, vectors[index] ?? []);
  });

  return {
    dataset,
    bundle: {
      nodes: dataset.nodes,
      edges: dataset.edges,
      chunks: dataset.chunks,
      mentions,
      embeddings,
      embedderName: embedder.name,
      dimensions: embedder.dimensions,
    },
  };
}

/** `Entity:Party:Organization:Supplier:Node` — the label chain written to Neo4j. */
export function labelChainFor(node: GraphNode): string[] {
  if (node.type === documentChunkClass()) return ['Chunk', 'DocumentChunk', 'Node'];
  return [...labelsForClass(node.type), 'Node'];
}

/** Searchable text stored on the node so the full-text index has something to bite on. */
export function nodeSearchText(node: GraphNode): string {
  const cls = CLASS_BY_ID.get(node.type);
  const parts = [node.label, node.description ?? '', cls?.label ?? '', ...(cls?.keywords ?? [])];
  for (const key of ['name', 'sku', 'country', 'docType', 'criticality', 'status', 'severity', 'version']) {
    const value = node.props[key];
    if (typeof value === 'string') parts.push(value);
  }
  return parts.filter(Boolean).join(' \n ');
}
