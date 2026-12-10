import { CLASS_BY_ID, OBJECT_PROPERTIES, ontology } from '@supplygraph/ontology';
import type { GraphEdge, GraphNode } from '@supplygraph/ontology';
import { buildAliasIndex, findMentions, type Chunk } from '../graph/dataset.js';
import { documentChunkClass, documentClass } from '../domains.js';
import { REL_LABELS } from '../graph/labels.js';
import { Bm25Index, cosineSimilarity, rrfFuse, tokenize } from './text.js';
import { toEdgeDTO, toNodeDTO } from './mapping.js';
import type {
  ChunkDTO,
  EntityHit,
  GraphStats,
  GraphStore,
  NeighborOptions,
  ScoredId,
  SubgraphDTO,
} from './types.js';

export interface SeedBundle {
  nodes: GraphNode[];
  edges: GraphEdge[];
  chunks: Chunk[];
  mentions: Map<string, string[]>;
  embeddings: Map<string, number[]>;
  embedderName: string;
  dimensions: number;
}

/**
 * In-process implementation of the same store contract as the Neo4j adapter.
 *
 * It exists so the project can be evaluated and unit-tested without Docker, and
 * so the retrieval ranking can be debugged without Cypher. The dataset, aliases
 * and mention index are identical to what the Neo4j loader writes, which keeps
 * the two backends behaviourally aligned.
 */
export class MemoryStore implements GraphStore {
  readonly kind = 'memory' as const;

  private readonly nodeMap = new Map<string, GraphNode>();
  private readonly edges: GraphEdge[] = [];
  private readonly adjacency = new Map<string, Array<{ edge: GraphEdge; other: string; direction: 1 | -1 }>>();
  private readonly chunkMap = new Map<string, Chunk>();
  private readonly mentions: Map<string, string[]>;
  private readonly embeddings: Map<string, number[]>;
  private readonly embedderName: string;
  private readonly dimensions: number;

  private readonly entityIndex: Bm25Index;
  private readonly chunkIndex: Bm25Index;
  private readonly aliasIndex: Map<string, string>;
  private readonly entityDegree = new Map<string, number>();
  private readonly documentTypes: Set<string>;

  constructor(private readonly bundle: SeedBundle) {
    this.documentTypes = new Set([documentClass(), documentChunkClass()]);
    this.mentions = bundle.mentions;
    this.embeddings = bundle.embeddings;
    this.embedderName = bundle.embedderName;
    this.dimensions = bundle.dimensions;

    for (const node of bundle.nodes) this.nodeMap.set(node.id, node);
    for (const chunk of bundle.chunks) this.chunkMap.set(chunk.id, chunk);

    for (const edge of bundle.edges) {
      this.edges.push(edge);
      this.pushAdjacency(edge.from, edge, edge.to, 1);
      this.pushAdjacency(edge.to, edge, edge.from, -1);
      this.entityDegree.set(edge.from, (this.entityDegree.get(edge.from) ?? 0) + 1);
      this.entityDegree.set(edge.to, (this.entityDegree.get(edge.to) ?? 0) + 1);
    }

    const entityDocs = bundle.nodes
      .filter((n) => !this.documentTypes.has(n.type))
      .map((n) => {
        const keywords = CLASS_BY_ID.get(n.type)?.keywords?.join(' ') ?? '';
        return {
          id: n.id,
          text: `${n.label} ${n.description ?? ''} ${Object.values(n.props).join(' ')} ${keywords}`,
        };
      });

    this.entityIndex = new Bm25Index(entityDocs);
    this.chunkIndex = new Bm25Index(
      bundle.chunks.map((c) => ({ id: c.id, text: `${c.heading} ${c.text}` })),
    );
    this.aliasIndex = buildAliasIndex(bundle.nodes.filter((n) => !this.documentTypes.has(n.type)));
  }

  private pushAdjacency(from: string, edge: GraphEdge, other: string, direction: 1 | -1) {
    const list = this.adjacency.get(from) ?? [];
    list.push({ edge, other, direction });
    this.adjacency.set(from, list);
  }

  async init(): Promise<void> {
    /* nothing to do */
  }

  async health() {
    return { ok: true, backend: 'memory' };
  }

  async stats(): Promise<GraphStats> {
    const byClass: Record<string, number> = {};
    for (const node of this.nodeMap.values()) byClass[node.type] = (byClass[node.type] ?? 0) + 1;
    const byRelation: Record<string, number> = {};
    for (const edge of this.edges) byRelation[edge.rel] = (byRelation[edge.rel] ?? 0) + 1;
    return {
      backend: 'memory',
      nodes: this.nodeMap.size,
      edges: this.edges.length,
      documents: [...this.nodeMap.values()].filter((n) => n.type === documentClass()).length,
      chunks: this.chunkMap.size,
      byClass,
      byRelation,
      embedder: this.embedderName,
      embeddingDimensions: this.dimensions,
      ontology: {
        classes: ontology.classes.length,
        objectProperties: ontology.objectProperties.length,
        datatypeProperties: ontology.datatypeProperties.length,
        version: ontology.version,
      },
    };
  }

  async getNode(id: string) {
    const node = this.nodeMap.get(id);
    return node ? toNodeDTO(node, this.entityDegree.get(id) ?? 0) : undefined;
  }

  async getNodes(ids: string[]) {
    return ids
      .map((id) => this.nodeMap.get(id))
      .filter((n): n is GraphNode => !!n)
      .map((n) => toNodeDTO(n, this.entityDegree.get(n.id) ?? 0));
  }

  async listByClass(classId: string, limit = 200) {
    const out: ReturnType<typeof toNodeDTO>[] = [];
    for (const node of this.nodeMap.values()) {
      if (node.type !== classId) continue;
      out.push(toNodeDTO(node, this.entityDegree.get(node.id) ?? 0));
      if (out.length >= limit) break;
    }
    return out;
  }

  async listAllEntities(limit = 5000) {
    const out: ReturnType<typeof toNodeDTO>[] = [];
    for (const node of this.nodeMap.values()) {
      if (this.documentTypes.has(node.type)) continue;
      out.push(toNodeDTO(node, this.entityDegree.get(node.id) ?? 0));
      if (out.length >= limit) break;
    }
    return out;
  }

  async searchEntities(query: string, limit: number): Promise<EntityHit[]> {
    const exactId = this.nodeMap.get(query);
    const lexical = this.entityIndex.search(query, limit * 3);
    const normalized = query.trim().toLowerCase();
    const aliasHit = this.aliasIndex.get(normalized);

    const scores = new Map<string, number>();
    for (const hit of lexical) scores.set(hit.id, hit.score);
    if (aliasHit) scores.set(aliasHit, (scores.get(aliasHit) ?? 0) + 12);
    if (exactId) scores.set(exactId.id, (scores.get(exactId.id) ?? 0) + 20);

    // Substring sweep so an entry like "AX-200" is never missed.
    for (const node of this.nodeMap.values()) {
      if (this.documentTypes.has(node.type)) continue;
      if (node.label.toLowerCase().includes(normalized) && normalized.length > 2) {
        scores.set(node.id, (scores.get(node.id) ?? 0) + 6);
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, score]) => ({ node: toNodeDTO(this.nodeMap.get(id)!, this.entityDegree.get(id) ?? 0), score }));
  }

  async neighbors(ids: string[], options: NeighborOptions = {}): Promise<SubgraphDTO> {
    const depth = options.depth ?? 1;
    const limit = options.limit ?? 120;
    const relTypes = options.relTypes?.length ? new Set(options.relTypes) : undefined;
    const exclude = options.excludeClasses?.length ? new Set(options.excludeClasses) : undefined;
    const include = options.includeClasses?.length ? new Set(options.includeClasses) : undefined;

    const visited = new Set<string>();
    const edgesOut = new Map<string, GraphEdge>();
    let frontier = ids.filter((id) => this.nodeMap.has(id));
    for (const id of frontier) visited.add(id);

    for (let hop = 0; hop < depth && frontier.length; hop += 1) {
      const next: string[] = [];
      for (const id of frontier) {
        const node = this.nodeMap.get(id);
        if (!node || exclude?.has(node.type)) continue;
        for (const link of this.adjacency.get(id) ?? []) {
          if (relTypes && !relTypes.has(link.edge.rel)) continue;
          const other = this.nodeMap.get(link.other);
          if (!other) continue;
          if (include && !include.has(other.type) && !visited.has(other.id)) continue;
          edgesOut.set(`${link.edge.from}|${link.edge.rel}|${link.edge.to}`, link.edge);
          if (!visited.has(other.id) && visited.size < limit) {
            visited.add(other.id);
            next.push(other.id);
          }
        }
      }
      frontier = next;
    }

    const nodes = [...visited]
      .map((id) => this.nodeMap.get(id))
      .filter((n): n is GraphNode => !!n)
      .map((n) => toNodeDTO(n, this.entityDegree.get(n.id) ?? 0));

    const edges = [...edgesOut.values()]
      .filter((e) => visited.has(e.from) && visited.has(e.to))
      .map((e) => toEdgeDTO(e));

    return { nodes, edges };
  }

  async edgesAmong(ids: string[], limit = 500) {
    const set = new Set(ids);
    return this.edges
      .filter((e) => set.has(e.from) && set.has(e.to))
      .slice(0, limit)
      .map((e) => toEdgeDTO(e));
  }

  async shortestPath(fromId: string, toId: string, maxDepth = 6) {
    if (!this.nodeMap.has(fromId) || !this.nodeMap.has(toId)) return null;
    const prev = new Map<string, string>();
    const visited = new Set([fromId]);
    let frontier = [fromId];
    for (let depth = 0; depth < maxDepth && frontier.length; depth += 1) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const link of this.adjacency.get(id) ?? []) {
          if (visited.has(link.other)) continue;
          visited.add(link.other);
          prev.set(link.other, id);
          if (link.other === toId) {
            const path = [toId];
            let cursor = toId;
            while (cursor !== fromId) {
              const parent = prev.get(cursor);
              if (!parent) return null;
              path.unshift(parent);
              cursor = parent;
            }
            return path
              .map((pid) => this.nodeMap.get(pid))
              .filter((n): n is GraphNode => !!n)
              .map((n) => toNodeDTO(n, this.entityDegree.get(n.id) ?? 0));
          }
          next.push(link.other);
        }
      }
      frontier = next;
    }
    return null;
  }

  async fulltextChunks(query: string, limit: number): Promise<ScoredId[]> {
    return this.chunkIndex.search(query, limit);
  }

  async vectorChunks(embedding: number[], limit: number): Promise<ScoredId[]> {
    const scored: ScoredId[] = [];
    for (const [id, vector] of this.embeddings) {
      scored.push({ id, score: cosineSimilarity(embedding, vector) });
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async getChunks(ids: string[]): Promise<ChunkDTO[]> {
    return ids
      .map((id) => this.chunkMap.get(id))
      .filter((c): c is Chunk => !!c)
      .map((c) => ({
        id: c.id,
        docId: c.docId,
        docTitle: c.docTitle,
        docType: c.docType,
        date: c.date,
        heading: c.heading,
        text: c.text,
        orderIndex: c.orderIndex,
        mentions: (this.mentions.get(c.id) ?? []).map((id) => ({ id, label: this.nodeMap.get(id)?.label ?? id })),
      }));
  }

  async chunksMentioning(entityIds: string[], limit: number): Promise<ScoredId[]> {
    const wanted = new Set(entityIds);
    const scores: ScoredId[] = [];
    for (const [chunkId, mentioned] of this.mentions) {
      const overlap = mentioned.filter((id) => wanted.has(id)).length;
      if (overlap > 0) scores.push({ id: chunkId, score: overlap });
    }
    return scores.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async listDocuments() {
    const byDoc = new Map<string, { chunkCount: number; entityIds: Set<string> }>();
    for (const chunk of this.chunkMap.values()) {
      const entry = byDoc.get(chunk.docId) ?? { chunkCount: 0, entityIds: new Set<string>() };
      entry.chunkCount += 1;
      for (const id of chunk.declaredEntities) entry.entityIds.add(id);
      for (const id of this.mentions.get(chunk.id) ?? []) entry.entityIds.add(id);
      byDoc.set(chunk.docId, entry);
    }
    const docs = [...this.nodeMap.values()].filter((node) => node.type === documentClass());
    return docs
      .map((doc) => {
        const entry = byDoc.get(doc.id);
        return {
          id: doc.id,
          title: String(doc.props.name ?? doc.label),
          docType: String(doc.props.docType ?? 'document'),
          date: String(doc.props.date ?? ''),
          author: String(doc.props.author ?? ''),
          chunkCount: entry?.chunkCount ?? 0,
          entityIds: [...(entry?.entityIds ?? [])],
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  async listChunksForDocument(docId: string) {
    return [...this.chunkMap.values()]
      .filter((chunk) => chunk.docId === docId)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((chunk) => ({
        id: chunk.id,
        docId: chunk.docId,
        docTitle: chunk.docTitle,
        docType: chunk.docType,
        date: chunk.date,
        heading: chunk.heading,
        text: chunk.text,
        orderIndex: chunk.orderIndex,
        mentions: (this.mentions.get(chunk.id) ?? []).map((id) => ({ id, label: this.nodeMap.get(id)?.label ?? id })),
      }));
  }

  async close(): Promise<void> {
    /* nothing to do */
  }

  /** Used by the seeding script and the document page. */
  getChunkCount(): number {
    return this.chunkMap.size;
  }

  findMentionsIn(text: string): string[] {
    return findMentions(text, this.aliasIndex);
  }
}

export { REL_LABELS };
