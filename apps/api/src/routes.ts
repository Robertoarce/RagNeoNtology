import type { FastifyInstance } from 'fastify';
import { activeDomain, createLlm, documentClassIds, getRuntime, ontology, type BackendMode } from '@supplygraph/core';
import {
  ask,
  impactAnalysis,
  kitchenImpact,
  kitchenOverview,
  kitchenSources,
  orbitBody,
  orbitOverview,
  shoppingList,
  singleSourceExposure,
  supplierConcentration,
} from '@supplygraph/core';
import type { NodeDTO } from '@supplygraph/core';

function compareNodes(a: NodeDTO, b: NodeDTO): number {
  return a.label.localeCompare(b.label);
}

export function registerRoutes(app: FastifyInstance): void {
  app.get('/api/health', async () => {
    const runtime = await getRuntime();
    const [stats, health] = await Promise.all([runtime.store.stats(), runtime.store.health()]);
    const llm = createLlm();
    return {
      ok: health.ok,
      backend: runtime.backend,
      domain: {
        id: activeDomain().id,
        name: activeDomain().brand.name,
        tagline: activeDomain().brand.tagline,
        subtitle: activeDomain().brand.subtitle,
        insightsKind: activeDomain().insightsKind,
      },
      warning: runtime.warning,
      neo4j: health,
      embedder: { name: stats.embedder, dimensions: stats.embeddingDimensions },
      llm: llm.info,
      stats: {
        nodes: stats.nodes,
        edges: stats.edges,
        documents: stats.documents,
        chunks: stats.chunks,
        seededAt: stats.seededAt,
      },
      ontology: stats.ontology,
    };
  });

  app.get('/api/stats', async () => {
    const runtime = await getRuntime();
    return runtime.store.stats();
  });

  app.get('/api/domain', async () => {
    const domain = activeDomain();
    return {
      id: domain.id,
      brand: domain.brand,
      copy: domain.copy,
      suggestions: domain.suggestions,
      layers: domain.layers.map(({ id, label, description }) => ({ id, label, description })),
      insightsKind: domain.insightsKind,
    };
  });

  app.get('/api/layers', async () => {
    return activeDomain().layers.map((layer) => ({
      id: layer.id,
      label: layer.label,
      description: layer.description,
      classCount: layer.classes.length,
    }));
  });

  app.get('/api/ontology', async () => {
    return {
      title: ontology.title,
      version: ontology.version,
      namespace: ontology.namespace,
      dataNamespace: ontology.dataNamespace,
      description: ontology.description,
      classes: ontology.classes,
      objectProperties: ontology.objectProperties,
      datatypeProperties: ontology.datatypeProperties,
    };
  });

  app.get('/api/graph', async (request, reply) => {
    const query = request.query as { layer?: string; limit?: string; q?: string };
    const domain = activeDomain();
    const layers = new Map(domain.layers.map((entry) => [entry.id, entry]));
    const layerId = query.layer && layers.has(query.layer) ? query.layer : domain.layers[0]!.id;
    const layer = layers.get(layerId)!;
    const limit = Math.min(Number(query.limit ?? 400) || 400, 800);
    const runtime = await getRuntime();

    if (query.q && query.q.trim().length > 1) {
      const hits = await runtime.store.searchEntities(query.q.trim(), 6);
      if (!hits.length) return { nodes: [], edges: [], layer: layerId, meta: { reason: 'no match' } };
      const subgraph = await runtime.store.neighbors(
        hits.map((hit) => hit.node.id),
        { depth: 2, limit, excludeClasses: documentClassIds() },
      );
      return {
        ...subgraph,
        layer: layerId,
        meta: { seeds: hits.map((hit) => hit.node.id), mode: 'search' },
      };
    }

    const classes = layerId === 'all' ? [] : layer.classes;
    let nodes: NodeDTO[];
    if (classes.length) {
      const collected: NodeDTO[] = [];
      for (const classId of classes) {
        collected.push(...(await runtime.store.listByClass(classId, limit)));
      }
      const unique = new Map(collected.map((node) => [node.id, node]));
      nodes = [...unique.values()];
    } else {
      nodes = await runtime.store.listAllEntities(limit);
    }

    nodes = nodes.slice(0, limit).sort(compareNodes);
    const edges = await runtime.store.edgesAmong(
      nodes.map((node) => node.id),
      2000,
    );

    // Drop nodes that ended up isolated inside this layer — they add noise.
    const connected = new Set<string>();
    for (const edge of edges) {
      connected.add(edge.source);
      connected.add(edge.target);
    }
    const kept = nodes.filter((node) => connected.has(node.id));

    return {
      nodes: kept,
      edges: edges.filter((edge) => connected.has(edge.source) && connected.has(edge.target)),
      layer: layerId,
      meta: { mode: 'layer', label: layer.label, description: layer.description },
    };
  });

  app.get('/api/neighbors', async (request, reply) => {
    const query = request.query as { id?: string; ids?: string; depth?: string; rels?: string; limit?: string };
    const ids = (query.ids ?? query.id ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (!ids.length) {
      reply.code(400);
      return { error: 'Pass ?id=<nodeId> or ?ids=a,b,c' };
    }
    const runtime = await getRuntime();
    return runtime.store.neighbors(ids, {
      depth: Math.min(Number(query.depth ?? 1) || 1, 3),
      limit: Math.min(Number(query.limit ?? 150) || 150, 300),
      relTypes: query.rels ? query.rels.split(',').filter(Boolean) : undefined,
      excludeClasses: documentClassIds(),
    });
  });

  app.get('/api/node/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const runtime = await getRuntime();
    const node = await runtime.store.getNode(id);
    if (!node) {
      reply.code(404);
      return { error: `No node with id ${id}` };
    }
    const subgraph = await runtime.store.neighbors([id], { depth: 1, limit: 80, excludeClasses: documentClassIds() });
    const relations = subgraph.edges
      .filter((edge) => edge.source === id || edge.target === id)
      .map((edge) => {
        const otherId = edge.source === id ? edge.target : edge.source;
        const other = subgraph.nodes.find((candidate) => candidate.id === otherId);
        return {
          rel: edge.rel,
          label: edge.label,
          direction: edge.source === id ? 'out' : 'in',
          other: other ? { id: other.id, label: other.label, type: other.type, classLabel: other.classLabel } : null,
        };
      });
    return { node, relations };
  });

  app.get('/api/path', async (request, reply) => {
    const query = request.query as { from?: string; to?: string };
    if (!query.from || !query.to) {
      reply.code(400);
      return { error: 'Pass ?from=<nodeId>&to=<nodeId>' };
    }
    const runtime = await getRuntime();
    const path = await runtime.store.shortestPath(query.from, query.to, 6);
    return { path };
  });

  app.get('/api/search', async (request, reply) => {
    const query = request.query as { q?: string; limit?: string };
    if (!query.q) {
      reply.code(400);
      return { error: 'Pass ?q=<text>' };
    }
    const runtime = await getRuntime();
    const hits = await runtime.store.searchEntities(query.q, Math.min(Number(query.limit ?? 12) || 12, 40));
    return { hits };
  });

  app.get('/api/documents', async () => {
    const runtime = await getRuntime();
    const documents = await runtime.store.listDocuments();
    return { documents };
  });

  app.get('/api/documents/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const runtime = await getRuntime();
    const documents = await runtime.store.listDocuments();
    const document = documents.find((doc) => doc.id === id);
    if (!document) {
      reply.code(404);
      return { error: `No document with id ${id}` };
    }
    const node = await runtime.store.getNode(id);
    const chunks = await runtime.store.listChunksForDocument(id);
    return { document, node, chunks };
  });

  app.post('/api/ask', async (request, reply) => {
    const body = (request.body ?? {}) as { question?: string; topChunks?: number; hops?: number };
    const question = body.question?.trim();
    if (!question) {
      reply.code(400);
      return { error: 'Body must include a non-empty "question" string.' };
    }
    const runtime = await getRuntime();
    const result = await ask(runtime, question, {
      topChunks: Math.min(Math.max(Number(body.topChunks ?? 8) || 8, 3), 20),
      hops: Math.min(Math.max(Number(body.hops ?? 2) || 2, 1), 3),
    });
    return {
      question: result.question,
      answer: {
        text: result.answer.answer,
        citations: result.answer.citations,
        usedCitations: result.answer.usedCitations,
        provider: result.answer.provider,
        model: result.answer.model,
        latencyMs: result.answer.latencyMs,
        grounded: result.answer.grounded,
        note: result.answer.note,
      },
      retrieval: {
        entities: result.retrieval.entities.map((entity) => ({
          id: entity.node.id,
          label: entity.node.label,
          type: entity.node.type,
          classLabel: entity.node.classLabel,
          group: entity.node.group,
          score: Number(entity.score.toFixed(3)),
          via: entity.via,
        })),
        chunks: result.retrieval.chunks.map((chunk) => ({
          id: chunk.id,
          docId: chunk.docId,
          docTitle: chunk.docTitle,
          docType: chunk.docType,
          date: chunk.date,
          heading: chunk.heading,
          text: chunk.text,
          score: Number(chunk.score.toFixed(4)),
          ranks: chunk.ranks,
        })),
        facts: result.retrieval.facts.map((fact) => ({
          ref: fact.ref,
          predicate: fact.predicate,
          predicateLabel: fact.predicateLabel,
          weight: fact.weight,
          subject: { id: fact.subject.id, label: fact.subject.label, type: fact.subject.type, classLabel: fact.subject.classLabel },
          object: { id: fact.object.id, label: fact.object.label, type: fact.object.type, classLabel: fact.object.classLabel },
        })),
        subgraph: result.retrieval.subgraph,
        timings: result.retrieval.timings,
        stats: result.retrieval.stats,
      },
      totalMs: result.totalMs,
      backend: runtime.backend,
    };
  });

  app.get('/api/impact', async (request, reply) => {
    const query = request.query as { id?: string };
    if (!query.id) {
      reply.code(400);
      return { error: 'Pass ?id=<supplierId>' };
    }
    const runtime = await getRuntime();
    const analysis = await impactAnalysis(runtime.store, query.id);
    if (!analysis) {
      reply.code(404);
      return { error: `No node with id ${query.id}` };
    }
    return analysis;
  });

  app.get('/api/exposure', async () => {
    const runtime = await getRuntime();
    return { rows: await singleSourceExposure(runtime.store) };
  });

  app.get('/api/concentration', async () => {
    const runtime = await getRuntime();
    return { rows: await supplierConcentration(runtime.store) };
  });

  // ── baking domain ────────────────────────────────────────────────────────
  app.get('/api/kitchen/overview', async () => {
    const runtime = await getRuntime();
    const [sources, overview, occasions] = await Promise.all([
      kitchenSources(runtime.store),
      kitchenOverview(runtime.store),
      runtime.store.listByClass('bk:Occasion', 20),
    ]);
    return { sources, occasions, ...overview };
  });

  app.get('/api/kitchen/impact', async (request, reply) => {
    const query = request.query as { id?: string };
    if (!query.id) {
      reply.code(400);
      return { error: 'Pass ?id=<ingredientId>' };
    }
    const runtime = await getRuntime();
    const impact = await kitchenImpact(runtime.store, query.id);
    if (!impact) {
      reply.code(404);
      return { error: `No node with id ${query.id}` };
    }
    return impact;
  });

  app.get('/api/kitchen/shopping', async (request, reply) => {
    const query = request.query as { occasion?: string };
    if (!query.occasion) {
      reply.code(400);
      return { error: 'Pass ?occasion=<occasionId>' };
    }
    const runtime = await getRuntime();
    return { lines: await shoppingList(runtime.store, query.occasion) };
  });
  // ── orbit domain ─────────────────────────────────────────────────────────
  app.get('/api/orbit/overview', async () => {
    const runtime = await getRuntime();
    return orbitOverview(runtime.store);
  });

  app.get('/api/orbit/body', async (request, reply) => {
    const query = request.query as { id?: string };
    if (!query.id) {
      reply.code(400);
      return { error: 'Pass ?id=<bodyId>' };
    }
    const runtime = await getRuntime();
    const detail = await orbitBody(runtime.store, query.id);
    if (!detail) {
      reply.code(404);
      return { error: `No node with id ${query.id}` };
    }
    return detail;
  });

  app.get('/api/suggestions', async () => ({ suggestions: activeDomain().suggestions }));

  app.get('/api/runtime', async () => {
    const mode = (process.env.GRAPH_BACKEND as BackendMode | undefined) ?? 'auto';
    return {
      mode,
      embedder: process.env.OPENAI_API_KEY ? 'openai-compatible' : 'local-feature-hash-v1',
      llm: createLlm().info,
    };
  });
}
