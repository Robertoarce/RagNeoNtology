import neo4j, { type Driver, type QueryResult, type Session } from 'neo4j-driver';
import { CLASS_BY_ID, DOMAIN, OBJECT_PROPERTIES, ontology } from '@supplygraph/ontology';
import type { ClassGroup } from '@supplygraph/ontology';
import { classToLabel, relToType, typeToRel, TYPE_TO_REL } from '../graph/ids.js';
import { REL_LABELS } from '../graph/labels.js';
import { labelChainFor, nodeSearchText } from '../rag/indexing.js';
import { toLuceneQuery } from './text.js';
import type { SeedBundle } from './memory.js';
import type {
  ChunkDTO,
  EdgeDTO,
  EntityHit,
  GraphStats,
  GraphStore,
  NeighborOptions,
  NodeDTO,
  ScoredId,
  SubgraphDTO,
} from './types.js';

export interface Neo4jConfig {
  uri: string;
  user: string;
  password: string;
  database: string;
}

export function neo4jConfigFromEnv(env: NodeJS.ProcessEnv = process.env): Neo4jConfig {
  return {
    uri: env.NEO4J_URI?.trim() || (DOMAIN === 'supply' ? 'bolt://localhost:7687' : 'bolt://localhost:7688'),
    user: env.NEO4J_USER?.trim() || 'neo4j',
    password: env.NEO4J_PASSWORD || 'supplygraph-dev',
    database: env.NEO4J_DATABASE?.trim() || 'neo4j',
  };
}

const INTERNAL_PROPS = new Set(['searchText', 'embedding', 'text', 'heading']);

function cleanProps(raw: Record<string, unknown>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (INTERNAL_PROPS.has(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'object') continue;
    out[key] = value as string | number | boolean;
  }
  return out;
}

function nodeToDTO(record: { id: string; type: string; label: string; description?: string; props: Record<string, unknown> }, degree?: number): NodeDTO {
  const cls = CLASS_BY_ID.get(record.type);
  const dto: NodeDTO = {
    id: record.id,
    type: record.type,
    classLabel: cls?.label ?? classToLabel(record.type),
    group: (cls?.group ?? 'knowledge') as ClassGroup,
    shape: cls?.shape ?? 'ellipse',
    label: record.label,
    props: cleanProps(record.props),
  };
  if (record.description) dto.description = record.description;
  if (typeof degree === 'number') dto.degree = degree;
  return dto;
}

function fromNeo4jNode(node: {
  properties: Record<string, unknown>;
}): { id: string; type: string; label: string; description?: string; props: Record<string, unknown> } {
  const props = node.properties;
  return {
    id: String(props.id),
    type: String(props.type),
    label: String(props.label ?? props.id),
    description: props.description ? String(props.description) : undefined,
    props,
  };
}

/** Neo4j-backed store. All traversal respects the ontology: only real object properties exist as relationship types. */
export class Neo4jStore implements GraphStore {
  readonly kind = 'neo4j' as const;
  private readonly driver: Driver;
  private readonly database: string;

  constructor(private readonly config: Neo4jConfig) {
    this.database = config.database;
    this.driver = neo4j.driver(
      config.uri,
      neo4j.auth.basic(config.user, config.password),
      { disableLosslessIntegers: true, maxConnectionPoolSize: 20, connectionTimeout: 8000 },
    );
  }

  async init(): Promise<void> {
    await this.driver.verifyConnectivity();
  }

  private async run<T = Record<string, unknown>>(
    cypher: string,
    params: Record<string, unknown> = {},
  ): Promise<Array<T>> {
    const session: Session = this.driver.session({ database: this.database });
    try {
      const result: QueryResult = await session.run(cypher, params);
      return result.records.map((record) => record.toObject() as T);
    } finally {
      await session.close();
    }
  }

  async health() {
    try {
      await this.driver.verifyConnectivity();
      const rows = await this.run<{ n: number }>('MATCH (n:Entity) RETURN count(n) AS n');
      return { ok: true, backend: 'neo4j', error: rows[0]?.n ? undefined : 'database is empty — run pnpm seed' };
    } catch (error) {
      return { ok: false, backend: 'neo4j', error: (error as Error).message };
    }
  }

  async stats(): Promise<GraphStats> {
    const [entityCount, edgeCount, classRows, relRows, docCount, chunkCount, metaRows] = await Promise.all([
      this.run<{ n: number }>('MATCH (n:Entity) RETURN count(n) AS n'),
      this.run<{ n: number }>('MATCH (a:Entity)-[r]->(b:Entity) RETURN count(r) AS n'),
      this.run<{ type: string; count: number }>('MATCH (n:Entity) RETURN n.type AS type, count(*) AS count'),
      this.run<{ type: string; count: number }>('MATCH (a:Entity)-[r]->(b:Entity) RETURN type(r) AS type, count(*) AS count'),
      this.run<{ n: number }>("MATCH (n:Document) RETURN count(n) AS n"),
      this.run<{ n: number }>('MATCH (c:Chunk) RETURN count(c) AS n'),
      this.run<{ props: Record<string, unknown> }>('MATCH (m:Meta) RETURN properties(m) AS props'),
    ]);

    const byClass: Record<string, number> = {};
    for (const row of classRows) byClass[row.type] = Number(row.count);

    const byRelation: Record<string, number> = {};
    for (const row of relRows) {
      const rel = typeToRel(row.type);
      if (rel) byRelation[rel] = Number(row.count);
    }

    const meta = (metaRows[0]?.props ?? {}) as Record<string, unknown>;
    return {
      backend: 'neo4j',
      nodes: Number(entityCount[0]?.n ?? 0),
      edges: Number(edgeCount[0]?.n ?? 0),
      documents: Number(docCount[0]?.n ?? 0),
      chunks: Number(chunkCount[0]?.n ?? 0),
      byClass,
      byRelation,
      embedder: typeof meta.embedder === 'string' ? meta.embedder : 'unknown',
      embeddingDimensions: Number(meta.dimensions ?? 0),
      seededAt: typeof meta.value === 'string' ? meta.value : undefined,
      ontology: {
        classes: ontology.classes.length,
        objectProperties: ontology.objectProperties.length,
        datatypeProperties: ontology.datatypeProperties.length,
        version: ontology.version,
      },
    };
  }

  async getNode(id: string): Promise<NodeDTO | undefined> {
    const rows = await this.run<{ n: unknown }>('MATCH (n:Entity {id: $id}) RETURN n LIMIT 1', { id });
    if (!rows.length) return undefined;
    return nodeToDTO(fromNeo4jNode(rows[0]!.n as { properties: Record<string, unknown> }));
  }

  async getNodes(ids: string[]): Promise<NodeDTO[]> {
    if (!ids.length) return [];
    const rows = await this.run<{ n: unknown }>('MATCH (n:Entity) WHERE n.id IN $ids RETURN n', { ids });
    return rows.map((row) => nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> })));
  }

  async listByClass(classId: string, limit = 200): Promise<NodeDTO[]> {
    const rows = await this.run<{ n: unknown }>(
      'MATCH (n:Entity {type: $class}) RETURN n ORDER BY n.label LIMIT $limit',
      { class: classId, limit: neo4j.int(limit) },
    );
    return rows.map((row) => nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> })));
  }

  async listAllEntities(limit = 5000): Promise<NodeDTO[]> {
    const rows = await this.run<{ n: unknown }>(
      'MATCH (n:Entity) WHERE NOT n:Document RETURN n ORDER BY n.label LIMIT $limit',
      { limit: neo4j.int(limit) },
    );
    return rows.map((row) => nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> })));
  }

  async searchEntities(query: string, limit: number): Promise<EntityHit[]> {
    const lucene = toLuceneQuery(query);
    const scores = new Map<string, { node: NodeDTO; score: number }>();

    if (lucene) {
      try {
        const rows = await this.run<{ n: unknown; score: number }>(
          `CALL db.index.fulltext.queryNodes('entityFulltext', $q, {limit: $limit})
           YIELD node, score
           WHERE NOT node:DocumentChunk AND NOT node:Document
           RETURN node AS n, score`,
          { q: lucene, limit: neo4j.int(limit * 3) },
        );
        for (const row of rows) {
          const dto = nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> }));
          scores.set(dto.id, { node: dto, score: Number(row.score) });
        }
      } catch {
        // the index is missing before the first seed; the containment sweep below still works
      }
    }

    const needle = query.trim().toLowerCase();
    if (needle.length > 2) {
      const rows = await this.run<{ n: unknown }>(
        `MATCH (n:Entity)
         WHERE NOT n:Document AND (toLower(n.label) CONTAINS $needle OR toLower(coalesce(n.name,'')) CONTAINS $needle)
         RETURN n LIMIT $limit`,
        { needle, limit: neo4j.int(limit * 2) },
      );
      for (const row of rows) {
        const dto = nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> }));
        const existing = scores.get(dto.id);
        scores.set(dto.id, { node: dto, score: (existing?.score ?? 0) + 4 });
      }
    }

    return [...scores.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async neighbors(ids: string[], options: NeighborOptions = {}): Promise<SubgraphDTO> {
    const depth = Math.min(options.depth ?? 1, 4);
    const limit = options.limit ?? 150;
    const skipClasses = new Set(options.excludeClasses ?? []);
    const includeClasses = options.includeClasses ? new Set(options.includeClasses) : undefined;

    const nodeMap = new Map<string, NodeDTO>();
    const edgeMap = new Map<string, EdgeDTO>();
    let frontier = [...new Set(ids)];

    const seedRows = await this.run<{ n: unknown }>('MATCH (n:Entity) WHERE n.id IN $ids RETURN n', { ids: frontier });
    for (const row of seedRows) {
      const dto = nodeToDTO(fromNeo4jNode(row.n as { properties: Record<string, unknown> }));
      nodeMap.set(dto.id, dto);
    }

    for (let hop = 0; hop < depth && frontier.length && nodeMap.size < limit; hop += 1) {
      const rows = await this.run<{
        fromNode: unknown;
        toNode: unknown;
        relType: string;
        startId: string;
        relProps?: Record<string, string | number | boolean | null>;
      }>(
        // `a` is always the frontier node and `b` its neighbour; the stored
        // direction of the relationship is recovered separately so arrows stay
        // truthful without breaking the breadth-first chain.
        `UNWIND $ids AS id
         MATCH (a:Entity {id: id})-[r]-(b:Entity)
         RETURN a AS fromNode, b AS toNode, type(r) AS relType,
                startNode(r).id AS startId, properties(r) AS relProps`,
        { ids: frontier },
      );

      const next: string[] = [];
      for (const row of rows) {
        const origin = nodeToDTO(fromNeo4jNode(row.fromNode as { properties: Record<string, unknown> }));
        const neighbour = nodeToDTO(fromNeo4jNode(row.toNode as { properties: Record<string, unknown> }));
        const rel = typeToRel(row.relType);
        if (!rel) continue;
        if (skipClasses.has(origin.type) || skipClasses.has(neighbour.type)) continue;
        if (includeClasses && !includeClasses.has(neighbour.type) && !nodeMap.has(neighbour.id)) continue;

        if (!nodeMap.has(origin.id) && nodeMap.size < limit) nodeMap.set(origin.id, origin);
        if (!nodeMap.has(neighbour.id) && nodeMap.size < limit) {
          nodeMap.set(neighbour.id, neighbour);
          next.push(neighbour.id);
        }

        const forward = String(row.startId) === origin.id;
        const source = forward ? origin : neighbour;
        const target = forward ? neighbour : origin;
        const edgeId = `${source.id}|${rel}|${target.id}`;
        if (!edgeMap.has(edgeId)) {
          edgeMap.set(edgeId, {
            id: edgeId,
            source: source.id,
            target: target.id,
            rel,
            type: relToType(rel),
            label: REL_LABELS[rel] ?? rel.split(':').pop() ?? rel,
            derived: rel === 'sg:incorporates',
            props: (row.relProps ?? {}) as Record<string, string | number | boolean | null>,
          });
        }
      }
      frontier = next;
    }

    return { nodes: [...nodeMap.values()], edges: [...edgeMap.values()] };
  }

  async edgesAmong(ids: string[], limit = 600): Promise<EdgeDTO[]> {
    if (ids.length < 2) return [];
    const rows = await this.run<{ fromId: string; toId: string; relType: string; relProps?: Record<string, string | number | boolean | null> }>(
      `MATCH (a:Entity)-[r]->(b:Entity)
       WHERE a.id IN $ids AND b.id IN $ids
       RETURN a.id AS fromId, b.id AS toId, type(r) AS relType
       LIMIT $limit`,
      { ids, limit: neo4j.int(limit) },
    );
    const out: EdgeDTO[] = [];
    for (const row of rows) {
      const rel = typeToRel(row.relType);
      if (!rel) continue;
      out.push({
        id: `${row.fromId}|${rel}|${row.toId}`,
        source: row.fromId,
        target: row.toId,
        rel,
        type: row.relType,
        label: REL_LABELS[rel] ?? rel.split(':').pop() ?? rel,
        derived: rel === 'sg:incorporates',
        props: (row.relProps ?? {}) as Record<string, string | number | boolean | null>,
      });
    }
    return out;
  }

  async shortestPath(fromId: string, toId: string, maxDepth = 6): Promise<NodeDTO[] | null> {
    if (fromId === toId) {
      const node = await this.getNode(fromId);
      return node ? [node] : null;
    }
    const rows = await this.run<{ ns: unknown[] }>(
      `MATCH (a:Entity {id: $fromId}), (b:Entity {id: $toId})
       MATCH p = shortestPath((a)-[*..${Math.min(maxDepth, 6)}]-(b))
       RETURN [n IN nodes(p) | n] AS ns
       LIMIT 1`,
      { fromId, toId },
    );
    if (!rows.length) return null;
    return rows[0]!.ns.map((n) => nodeToDTO(fromNeo4jNode(n as { properties: Record<string, unknown> })));
  }

  async fulltextChunks(query: string, limit: number): Promise<ScoredId[]> {
    const lucene = toLuceneQuery(query);
    if (!lucene) return [];
    try {
      return await this.run<ScoredId>(
        `CALL db.index.fulltext.queryNodes('chunkFulltext', $q, {limit: $limit})
         YIELD node, score
         RETURN node.id AS id, score`,
        { q: lucene, limit: neo4j.int(limit) },
      );
    } catch {
      return [];
    }
  }

  async vectorChunks(embedding: number[], limit: number): Promise<ScoredId[]> {
    try {
      return await this.run<ScoredId>(
        `CALL db.index.vector.queryNodes('chunkEmbeddings', $k, $vector)
         YIELD node, score
         RETURN node.id AS id, score`,
        { k: neo4j.int(limit), vector: embedding },
      );
    } catch {
      return [];
    }
  }

  async getChunks(ids: string[]): Promise<ChunkDTO[]> {
    if (!ids.length) return [];
    const rows = await this.run<{
      id: string;
      docId: string;
      docTitle: string;
      docType: string;
      date: string;
      heading: string;
      text: string;
      orderIndex: number;
      mentions: Array<{ id: string; label: string }>;
    }>(
      `MATCH (c:Chunk) WHERE c.id IN $ids
       OPTIONAL MATCH (c)-[:MENTIONS]->(e:Entity)
       RETURN c.id AS id, c.docId AS docId, c.docTitle AS docTitle, c.docType AS docType,
              c.date AS date, c.heading AS heading, c.text AS text, c.orderIndex AS orderIndex,
              collect(DISTINCT { id: e.id, label: e.label }) AS mentions`,
      { ids },
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids
      .map((id) => byId.get(id))
      .filter((row): row is NonNullable<typeof row> => !!row)
      .map((row) => ({
        id: row.id,
        docId: row.docId,
        docTitle: row.docTitle,
        docType: row.docType,
        date: row.date,
        heading: row.heading,
        text: row.text,
        orderIndex: Number(row.orderIndex ?? 0),
        mentions: (row.mentions ?? []).filter((mention) => mention && mention.id),
      }));
  }

  async chunksMentioning(entityIds: string[], limit: number): Promise<ScoredId[]> {
    if (!entityIds.length) return [];
    return this.run<ScoredId>(
      `MATCH (c:Chunk)-[:MENTIONS]->(e:Entity)
       WHERE e.id IN $ids
       RETURN c.id AS id, count(*) AS score
       ORDER BY score DESC LIMIT $limit`,
      { ids: entityIds, limit: neo4j.int(limit) },
    );
  }

  async listDocuments() {
    const rows = await this.run<{
      id: string;
      name: string;
      docType: string;
      date: string;
      author: string;
      chunkCount: number;
      entityIds: string[];
    }>(
      `MATCH (d:Document)
       OPTIONAL MATCH (d)-[:HAS_CHUNK]->(c:Chunk)
       OPTIONAL MATCH (d)-[:DOCUMENTS]->(e:Entity)
       WITH d, count(DISTINCT c) AS chunkCount, collect(DISTINCT e.id) AS entityIds
       RETURN d.id AS id, d.name AS name, d.docType AS docType, d.date AS date,
              d.author AS author, chunkCount, entityIds
       ORDER BY d.date DESC`,
    );
    return rows.map((row) => ({
      id: row.id,
      title: row.name,
      docType: row.docType,
      date: row.date,
      author: row.author,
      chunkCount: Number(row.chunkCount),
      entityIds: (row.entityIds ?? []).filter(Boolean),
    }));
  }

  async listChunksForDocument(docId: string): Promise<ChunkDTO[]> {
    const rows = await this.run<{
      id: string;
      docId: string;
      docTitle: string;
      docType: string;
      date: string;
      heading: string;
      text: string;
      orderIndex: number;
      mentions: Array<{ id: string; label: string }>;
    }>(
      `MATCH (c:Chunk {docId: $docId})
       OPTIONAL MATCH (c)-[:MENTIONS]->(e:Entity)
       RETURN c.id AS id, c.docId AS docId, c.docTitle AS docTitle, c.docType AS docType,
              c.date AS date, c.heading AS heading, c.text AS text, c.orderIndex AS orderIndex,
              collect(DISTINCT { id: e.id, label: e.label }) AS mentions
       ORDER BY c.orderIndex`,
      { docId },
    );
    return rows.map((row) => ({
      id: row.id,
      docId: row.docId,
      docTitle: row.docTitle,
      docType: row.docType,
      date: row.date,
      heading: row.heading,
      text: row.text,
      orderIndex: Number(row.orderIndex ?? 0),
      mentions: (row.mentions ?? []).filter((mention) => mention && mention.id),
    }));
  }

  async close(): Promise<void> {
    await this.driver.close();
  }

  // ── seeding ───────────────────────────────────────────────────────────────

  /**
   * Rebuild the graph from a prepared bundle. Destructive by design: the demo
   * graph is generated, never hand-edited, so a clean reload is the safest
   * idempotent operation.
   */
  async applySeed(bundle: SeedBundle, options: { reset?: boolean } = {}): Promise<{ nodes: number; edges: number; mentions: number }> {
    const session = this.driver.session({ database: this.database });
    try {
      await session.run('MATCH (n) DETACH DELETE n');

      await session.run('CREATE CONSTRAINT node_id IF NOT EXISTS FOR (n:Node) REQUIRE n.id IS UNIQUE');
      await session.run('CREATE CONSTRAINT ontology_class_id IF NOT EXISTS FOR (n:OntologyClass) REQUIRE n.id IS UNIQUE');
      await session.run('CREATE CONSTRAINT ontology_property_id IF NOT EXISTS FOR (n:OntologyProperty) REQUIRE n.id IS UNIQUE');

      // Vector index — recreate when the embedding dimension changed.
      const dimensions = bundle.dimensions;
      const existing = await session.run(
        "SHOW INDEXES YIELD name, options WHERE name = 'chunkEmbeddings' RETURN options",
      );
      const existingDims = Number(
        (existing.records[0]?.get('options') as { indexConfig?: { 'vector.dimensions'?: number } } | undefined)
          ?.indexConfig?.['vector.dimensions'] ?? 0,
      );
      if (existing.records.length && existingDims !== dimensions) {
        await session.run('DROP INDEX chunkEmbeddings IF EXISTS');
      }
      await session.run(
        `CREATE VECTOR INDEX chunkEmbeddings IF NOT EXISTS
         FOR (c:Chunk) ON (c.embedding)
         OPTIONS { indexConfig: { \`vector.dimensions\`: ${Number(dimensions)}, \`vector.similarity_function\`: 'cosine' } }`,
      );

      await session.run(
        `CREATE FULLTEXT INDEX entityFulltext IF NOT EXISTS FOR (n:Entity) ON EACH [n.label, n.searchText]`,
      );
      await session.run(
        `CREATE FULLTEXT INDEX chunkFulltext IF NOT EXISTS FOR (c:Chunk) ON EACH [c.heading, c.text]`,
      );

      // Nodes, grouped by label chain so each statement can use static labels.
      const groups = new Map<string, Array<Record<string, unknown>>>();
      for (const node of bundle.nodes) {
        const labels = labelChainFor(node);
        const key = labels.join(':');
        const rows = groups.get(key) ?? [];
        rows.push({
          id: node.id,
          type: node.type,
          label: node.label,
          description: node.description ?? null,
          searchText: nodeSearchText(node),
          props: Object.fromEntries(Object.entries(node.props).filter(([, v]) => v !== null && v !== undefined)),
        });
        groups.set(key, rows);
      }
      for (const [labels, rows] of groups) {
        await session.run(
          `UNWIND $rows AS row
           CREATE (n:${labels})
           SET n += row.props
           SET n.id = row.id, n.type = row.type, n.label = row.label, n.searchText = row.searchText
           SET n.description = row.description`,
          { rows },
        );
      }

      // Relationships, grouped by type.
      const relGroups = new Map<string, Array<Record<string, unknown>>>();
      for (const edge of bundle.edges) {
        const type = relToType(edge.rel);
        const rows = relGroups.get(type) ?? [];
        rows.push({ from: edge.from, to: edge.to, props: edge.props ?? {} });
        relGroups.set(type, rows);
      }
      for (const [type, rows] of relGroups) {
        await session.run(
          `UNWIND $rows AS row
           MATCH (a:Node {id: row.from})
           MATCH (b:Node {id: row.to})
           CREATE (a)-[r:${type}]->(b)
           SET r += row.props`,
          { rows },
        );
      }

      // Chunk payload + embeddings, then the MENTIONS bridges.
      for (const chunk of bundle.chunks) {
        await session.run(
          `MATCH (c:Chunk {id: $id})
           SET c.docId = $docId, c.docTitle = $docTitle, c.docType = $docType,
               c.date = $date, c.heading = $heading, c.text = $text, c.orderIndex = $orderIndex`,
          {
            id: chunk.id,
            docId: chunk.docId,
            docTitle: chunk.docTitle,
            docType: chunk.docType,
            date: chunk.date,
            heading: chunk.heading,
            text: chunk.text,
            orderIndex: chunk.orderIndex,
          },
        );
        const vector = bundle.embeddings.get(chunk.id);
        if (vector?.length) {
          await session.run('MATCH (c:Chunk {id: $id}) SET c.embedding = $vector', { id: chunk.id, vector });
        }
      }

      const mentionRows: Array<{ from: string; to: string }> = [];
      for (const [chunkId, entityIds] of bundle.mentions) {
        for (const entityId of entityIds) mentionRows.push({ from: chunkId, to: entityId });
      }
      for (let i = 0; i < mentionRows.length; i += 500) {
        await session.run(
          `UNWIND $rows AS row
           MATCH (c:Chunk {id: row.from})
           MATCH (e:Entity {id: row.to})
           CREATE (c)-[:MENTIONS]->(e)`,
          { rows: mentionRows.slice(i, i + 500) },
        );
      }

      await this.loadOntology(session);

      await session.run(
        `MERGE (m:Meta {key: 'seed'})
         SET m.value = $now, m.embedder = $embedder, m.dimensions = $dimensions, m.ontology = $version`,
        {
          now: new Date().toISOString(),
          embedder: bundle.embedderName,
          dimensions: dimensions,
          version: ontology.version,
        },
      );

      // Meta fields back the stats endpoint (key/value/name).
      await session.run(
        `MATCH (m:Meta {key:'seed'})
         SET m.name = 'Seed metadata'`,
      );

      return { nodes: bundle.nodes.length, edges: bundle.edges.length, mentions: mentionRows.length };
    } finally {
      await session.close();
    }
  }

  /** Block until the full-text and vector indexes report ONLINE. */
  async waitForIndexes(timeoutMs = 90_000): Promise<Array<{ name: string; state: string }>> {
    const started = Date.now();
    for (;;) {
      const rows = await this.run<{ name: string; state: string; population: number }>(
        `SHOW INDEXES YIELD name, state, populationPercent
         WHERE name IN ['chunkEmbeddings', 'entityFulltext', 'chunkFulltext']
         RETURN name, state, populationPercent AS population`,
      );
      const ready = rows.length >= 3 && rows.every((row) => row.state === 'ONLINE');
      if (ready) return rows.map((row) => ({ name: row.name, state: row.state }));
      if (Date.now() - started > timeoutMs) {
        throw new Error(
          `Indexes did not come online within ${timeoutMs}ms: ${rows.map((row) => `${row.name}=${row.state}`).join(', ')}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  /** Load the ontology itself as graph data, so the schema is queryable. */
  private async loadOntology(session: Session): Promise<void> {
    const classes = ontology.classes.map((cls) => ({
      id: cls.id,
      label: cls.label,
      comment: cls.comment,
      abstract: cls.abstract ?? false,
      group: cls.group,
      shape: cls.shape,
      parent: cls.parent ?? null,
      keywords: cls.keywords ?? [],
    }));
    await session.run(
      `UNWIND $rows AS row
       MERGE (c:OntologyClass {id: row.id})
       SET c += row`,
      { rows: classes },
    );

    const subclassEdges = ontology.classes
      .filter((cls) => !!cls.parent)
      .map((cls) => ({ child: cls.id, parent: cls.parent }));
    await session.run(
      `UNWIND $rows AS row
       MATCH (c:OntologyClass {id: row.child}), (p:OntologyClass {id: row.parent})
       MERGE (c)-[:SUBCLASS_OF]->(p)`,
      { rows: subclassEdges },
    );

    const properties = [
      ...ontology.objectProperties.map((prop) => ({
        id: prop.id,
        label: prop.label,
        comment: prop.comment,
        kind: 'object',
        domain: prop.domain,
        range: prop.range,
        traversal: prop.traversal,
        derived: prop.derived ?? false,
      })),
      ...ontology.datatypeProperties.map((prop) => ({
        id: prop.id,
        label: prop.label,
        comment: prop.comment,
        kind: 'datatype',
        domain: prop.domain,
        range: prop.range,
        traversal: 0,
        derived: false,
      })),
    ];
    await session.run(
      `UNWIND $rows AS row
       MERGE (p:OntologyProperty {id: row.id})
       SET p += row`,
      { rows: properties },
    );
    await session.run(
      `UNWIND $rows AS row
       MATCH (p:OntologyProperty {id: row.id}), (c:OntologyClass {id: row.domain})
       MERGE (p)-[:DOMAIN]->(c)`,
      { rows: properties.map((prop) => ({ id: prop.id, domain: prop.domain })) },
    );
    await session.run(
      `UNWIND $rows AS row
       MATCH (p:OntologyProperty {id: row.id}), (c:OntologyClass {id: row.range})
       MERGE (p)-[:RANGE]->(c)`,
      { rows: properties.map((prop) => ({ id: prop.id, range: prop.range })) },
    );
  }
}

export { TYPE_TO_REL };
