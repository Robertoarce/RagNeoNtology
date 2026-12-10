import { beforeAll, describe, expect, it } from 'vitest';
import { buildDataset, buildAliasIndex, findMentions } from '../graph/dataset.js';
import { buildRuntime, type Runtime } from '../rag/runtime.js';
import { ask } from '../rag/pipeline.js';

let runtime: Runtime;

beforeAll(async () => {
  process.env.GRAPH_BACKEND = 'memory';
  runtime = await buildRuntime('memory');
});

describe('dataset', () => {
  it('validates against the ontology without errors', () => {
    const dataset = buildDataset();
    const errors = dataset.issues.filter((issue) => issue.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('contains the expected demo scale', () => {
    const dataset = buildDataset();
    expect(dataset.nodes.length).toBeGreaterThan(150);
    expect(dataset.edges.length).toBeGreaterThan(300);
    expect(dataset.documents.length).toBeGreaterThan(10);
    expect(dataset.chunks.length).toBeGreaterThan(40);
  });

  it('materialises the multi-level BOM as incorporates edges', () => {
    const dataset = buildDataset();
    const edges = dataset.edges.filter(
      (edge) => edge.rel === 'sg:incorporates' && edge.from === 'prd-ax100',
    );
    const targets = edges.map((edge) => edge.to);
    expect(targets).toContain('cmp-stator');
    expect(targets).toContain('mat-ndfeb');
  });

  it('links a short supplier alias to the right node', () => {
    const dataset = buildDataset();
    const aliasIndex = buildAliasIndex(dataset.nodes.filter((node) => node.type !== 'sg:Document'));
    const mentions = findMentions('MagTech confirmed the buffer is intact', aliasIndex);
    expect(mentions).toContain('sup-magtech');
  });
});

describe('retrieval', () => {
  it('expands from a supplier to the products and customers it reaches', async () => {
    const subgraph = await runtime.store.neighbors(['sup-magtech'], { depth: 3, limit: 200 });
    const types = new Set(subgraph.nodes.map((node) => node.type));
    expect(types.has('sg:FinishedGood')).toBe(true);
    expect(types.has('sg:Customer')).toBe(true);
  });

  it('finds the buffer-stock clause for a contract question', async () => {
    const result = await ask(runtime, 'What does the MagTech supply agreement require for buffer stock?');
    const joined = result.retrieval.chunks.map((chunk) => chunk.text).join(' ');
    expect(joined.toLowerCase()).toContain('buffer');
    expect(result.answer.grounded).toBe(true);
    expect(result.answer.usedCitations.length).toBeGreaterThan(0);
  });

  it('is honest when the corpus has no answer', async () => {
    const result = await ask(runtime, 'What is the airspeed velocity of an unladen swallow?');
    expect(result.answer.grounded).toBe(false);
    expect(result.answer.answer).toMatch(/could not find evidence/i);
  });
});

describe('analytics', () => {
  it('computes downstream exposure for a single-source supplier', async () => {
    const { impactAnalysis } = await import('../analytics.js');
    const analysis = await impactAnalysis(runtime.store, 'sup-magtech');
    expect(analysis).not.toBeNull();
    expect(analysis!.products.length).toBeGreaterThan(0);
    expect(analysis!.customers.length).toBeGreaterThan(0);
    expect(analysis!.metrics.revenueAtRiskEur).toBeGreaterThan(0);
  });
});
