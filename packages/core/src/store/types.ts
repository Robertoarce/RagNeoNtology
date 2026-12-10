import type { ClassGroup } from '@supplygraph/ontology';

/** Wire format shared by the API and the web client. */

export interface NodeDTO {
  id: string;
  /** Ontology class, e.g. `sg:Supplier`. */
  type: string;
  classLabel: string;
  group: ClassGroup;
  shape: string;
  label: string;
  description?: string;
  props: Record<string, string | number | boolean | null>;
  degree?: number;
}

export interface EdgeDTO {
  id: string;
  source: string;
  target: string;
  /** Ontology property, e.g. `sg:supplies`. */
  rel: string;
  /** Neo4j relationship type, e.g. `SUPPLIES`. */
  type: string;
  label: string;
  derived?: boolean;
  weight?: number;
  /** Relationship properties, e.g. the quantity on a recipe -> ingredient edge. */
  props?: Record<string, string | number | boolean | null>;
}

export interface SubgraphDTO {
  nodes: NodeDTO[];
  edges: EdgeDTO[];
}

export interface ChunkDTO {
  id: string;
  docId: string;
  docTitle: string;
  docType: string;
  date: string;
  heading: string;
  text: string;
  orderIndex: number;
  /** Entities explicitly named in the passage, resolved to a readable label. */
  mentions: Array<{ id: string; label: string }>;
}

export interface GraphStats {
  backend: string;
  nodes: number;
  edges: number;
  documents: number;
  chunks: number;
  byClass: Record<string, number>;
  byRelation: Record<string, number>;
  embedder: string;
  embeddingDimensions: number;
  seededAt?: string;
  ontology: { classes: number; objectProperties: number; datatypeProperties: number; version: string };
}

export interface ScoredId {
  id: string;
  score: number;
}

export interface EntityHit {
  node: NodeDTO;
  score: number;
}

export interface NeighborOptions {
  relTypes?: string[];
  depth?: number;
  limit?: number;
  /** Node classes to keep in the result (defaults to everything). */
  includeClasses?: string[];
  /** Stop expanding through these classes (e.g. skip documents when showing the supply graph). */
  excludeClasses?: string[];
}

export interface DocumentDTO {
  id: string;
  title: string;
  docType: string;
  date: string;
  author: string;
  chunkCount: number;
  entityIds: string[];
}

export interface GraphStore {
  readonly kind: 'neo4j' | 'memory';

  init(): Promise<void>;
  health(): Promise<{ ok: boolean; backend: string; error?: string }>;
  stats(): Promise<GraphStats>;

  getNode(id: string): Promise<NodeDTO | undefined>;
  getNodes(ids: string[]): Promise<NodeDTO[]>;
  listByClass(classId: string, limit?: number): Promise<NodeDTO[]>;
  /** Every entity node (excluding documents and chunks) — used to build the alias index. */
  listAllEntities(limit?: number): Promise<NodeDTO[]>;

  searchEntities(query: string, limit: number): Promise<EntityHit[]>;
  neighbors(ids: string[], options?: NeighborOptions): Promise<SubgraphDTO>;
  edgesAmong(ids: string[], limit?: number): Promise<EdgeDTO[]>;
  shortestPath(fromId: string, toId: string, maxDepth?: number): Promise<NodeDTO[] | null>;

  fulltextChunks(query: string, limit: number): Promise<ScoredId[]>;
  vectorChunks(embedding: number[], limit: number): Promise<ScoredId[]>;
  getChunks(ids: string[]): Promise<ChunkDTO[]>;
  chunksMentioning(entityIds: string[], limit: number): Promise<ScoredId[]>;
  listDocuments(): Promise<DocumentDTO[]>;
  listChunksForDocument(docId: string): Promise<ChunkDTO[]>;

  close(): Promise<void>;
}

export const EMPTY_SUBGRAPH: SubgraphDTO = { nodes: [], edges: [] };

export function mergeSubgraphs(...graphs: SubgraphDTO[]): SubgraphDTO {
  const nodes = new Map<string, NodeDTO>();
  const edges = new Map<string, EdgeDTO>();
  for (const graph of graphs) {
    for (const node of graph.nodes) nodes.set(node.id, node);
    for (const edge of graph.edges) edges.set(edge.id, edge);
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
