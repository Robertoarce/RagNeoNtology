import type { FastifyInstance } from 'fastify';
import { createLlm, getRuntime, ontology, type BackendMode } from '@supplygraph/core';
import {
  ask,
  impactAnalysis,
  singleSourceExposure,
  supplierConcentration,
} from '@supplygraph/core';
import type { NodeDTO } from '@supplygraph/core';

/**
 * Graphs the explorer can show. Each layer is a set of ontology classes; edges
 * between the selected nodes are pulled from the graph itself, so a layer never
 * invents structure that is not in the data.
 */
const LAYERS: Record<string, { label: string; description: string; classes: string[] }> = {
  supply: {
    label: 'Supply network',
    description: 'Suppliers, materials, components and the products and customers they reach.',
    classes: [
      'sg:StrategicSupplier',
      'sg:Supplier',
      'sg:RawMaterial',
      'sg:Component',
      'sg:PackagingMaterial',
      'sg:FinishedGood',
      'sg:SemiFinished',
      'sg:Customer',
    ],
  },
  procurement: {
    label: 'Procurement',
    description: 'Requisitions, RFQs, agreements, purchase orders and the items they cover.',
    classes: [
      'sg:StrategicSupplier',
      'sg:Supplier',
      'sg:PurchaseOrder',
      'sg:PurchaseOrderLine',
      'sg:SupplyAgreement',
      'sg:Rfq',
      'sg:SupplierQuote',
      'sg:Requisition',
      'sg:RawMaterial',
      'sg:Component',
      'sg:FinishedGood',
    ],
  },
  production: {
    label: 'Production',
    description: 'Plants, work centres, production orders and the routings they execute.',
    classes: [
      'sg:Plant',
      'sg:WorkCenter',
      'sg:ProductionOrder',
      'sg:ProductionPlan',
      'sg:Routing',
      'sg:Operation',
      'sg:FinishedGood',
      'sg:Component',
    ],
  },
  engineering: {
    label: 'Engineering',
    description: 'Bills of materials, structure lines and engineering changes.',
    classes: [
      'sg:BillOfMaterials',
      'sg:BOMLine',
      'sg:EngineeringChange',
      'sg:FinishedGood',
      'sg:Component',
      'sg:RawMaterial',
    ],
  },
  risk: {
    label: 'Risk',
    description: 'Risk events and everything they touch: suppliers, items, facilities, customers.',
    classes: [
      'sg:RiskEvent',
      'sg:StrategicSupplier',
      'sg:Supplier',
      'sg:RawMaterial',
      'sg:Component',
      'sg:FinishedGood',
      'sg:Customer',
      'sg:Plant',
      'sg:NonConformance',
    ],
  },
  logistics: {
    label: 'Logistics',
    description: 'Lots, shipments, carriers, inventory positions and facilities.',
    classes: [
      'sg:Lot',
      'sg:Shipment',
      'sg:InventoryPosition',
      'sg:Carrier',
      'sg:Facility',
      'sg:Plant',
      'sg:DistributionCenter',
      'sg:Warehouse',
      'sg:RawMaterial',
      'sg:Component',
      'sg:FinishedGood',
      'sg:Customer',
    ],
  },
  all: {
    label: 'Everything',
    description: 'Every instance in the graph, documents excluded.',
    classes: [],
  },
};

const SUGGESTIONS = [
  'If Shenzhen MagTech stops shipping magnets, which products and customers are exposed?',
  'Which items are single-sourced and what revenue depends on them?',
  'Why is the AX-200 build at risk this quarter?',
  'What does the MagTech supply agreement require for buffer stock?',
  'Which suppliers have open quality issues and what is the containment?',
  'Where are the gear sets used and how much stock covers the AX-200?',
  'What is the lead-time gap between the 96-day magnet lead time and the 12-week buffer?',
  'Which risk events are still open and how severe are they?',
];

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

  app.get('/api/layers', async () => {
    return Object.entries(LAYERS).map(([id, layer]) => ({
      id,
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
    const layerId = query.layer && LAYERS[query.layer] ? query.layer : 'supply';
    const layer = LAYERS[layerId]!;
    const limit = Math.min(Number(query.limit ?? 400) || 400, 800);
    const runtime = await getRuntime();

    if (query.q && query.q.trim().length > 1) {
      const hits = await runtime.store.searchEntities(query.q.trim(), 6);
      if (!hits.length) return { nodes: [], edges: [], layer: layerId, meta: { reason: 'no match' } };
      const subgraph = await runtime.store.neighbors(
        hits.map((hit) => hit.node.id),
        { depth: 2, limit, excludeClasses: ['sg:Document', 'sg:DocumentChunk'] },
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
      excludeClasses: ['sg:Document', 'sg:DocumentChunk'],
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
    const subgraph = await runtime.store.neighbors([id], { depth: 1, limit: 80, excludeClasses: ['sg:Document', 'sg:DocumentChunk'] });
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

  app.get('/api/suggestions', async () => ({ suggestions: SUGGESTIONS }));

  app.get('/api/runtime', async () => {
    const mode = (process.env.GRAPH_BACKEND as BackendMode | undefined) ?? 'auto';
    return {
      mode,
      embedder: process.env.OPENAI_API_KEY ? 'openai-compatible' : 'local-feature-hash-v1',
      llm: createLlm().info,
    };
  });
}
