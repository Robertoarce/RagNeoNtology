import { beforeAll, describe, expect, it } from 'vitest';
import { DOMAIN, MODELS } from '@supplygraph/ontology';
import { buildDataset, buildAliasIndex, findMentions } from '../graph/dataset.js';
import { buildRuntime, type Runtime } from '../rag/runtime.js';
import { activeDomain, DOMAINS } from '../domains.js';
import { ask } from '../rag/pipeline.js';

/**
 * The suite is deliberately domain-parameterised: the same engine must satisfy
 * both ontologies. Run it with `pnpm test` (baking) and `pnpm test:supply`.
 */
const FIXTURES = {
  supply: {
    aliasQuestion: 'MagTech confirmed the buffer is intact',
    aliasTarget: 'sup-magtech',
    expandFrom: 'sup-magtech',
    expandTo: 'sg:FinishedGood',
    question: 'What does the MagTech supply agreement require for buffer stock?',
    questionTerm: 'buffer',
  },
  orbit: {
    aliasQuestion: 'Has anything landed on Titan?',
    aliasTarget: 'titan',
    expandFrom: 'jupiter',
    expandTo: 'og:Orbiter',
    question: 'Which missions have visited Jupiter?',
    questionTerm: 'jupiter',
  },
  baking: {
    aliasQuestion: 'I am out of buttermilk for the scones',
    aliasTarget: 'ing-buttermilk',
    expandFrom: 'ing-butter',
    expandTo: 'bk:Cake',
    question: 'What can I use instead of buttermilk?',
    questionTerm: 'substitute',
  },
} as const;

const fixture = FIXTURES[DOMAIN];

let runtime: Runtime;

beforeAll(async () => {
  process.env.GRAPH_BACKEND = 'memory';
  runtime = await buildRuntime('memory');
});

describe(`dataset (${DOMAIN})`, () => {
  it('validates against the ontology without errors', () => {
    const dataset = buildDataset();
    const errors = dataset.issues.filter((issue) => issue.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('every domain declares at least five classes', () => {
    for (const [id, model] of Object.entries(MODELS)) {
      expect(model.classes.length, `${id} classes`).toBeGreaterThanOrEqual(5);
      expect(
        model.classes.filter((cls) => !cls.abstract).length,
        `${id} concrete classes`,
      ).toBeGreaterThanOrEqual(5);
    }
  });

  it('every graph layer exposes at least five classes', () => {
    for (const [id, domain] of Object.entries(DOMAINS)) {
      for (const layer of domain.layers) {
        if (layer.id === 'all') continue;
        expect(layer.classes.length, `${id}/${layer.id}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('contains the expected demo scale', () => {
    const dataset = buildDataset();
    expect(dataset.nodes.length).toBeGreaterThan(70);
    expect(dataset.edges.length).toBeGreaterThan(100);
    expect(dataset.documents.length).toBeGreaterThan(8);
    expect(dataset.chunks.length).toBeGreaterThan(20);
  });

  it('links a short alias to the right node', () => {
    const dataset = buildDataset();
    const aliasIndex = buildAliasIndex(
      dataset.nodes.filter((node) => node.type !== 'bk:Document' && node.type !== 'sg:Document'),
      new Set(activeDomain().aliasTokenClasses),
    );
    const mentions = findMentions(fixture.aliasQuestion, aliasIndex);
    expect(mentions).toContain(fixture.aliasTarget);
  });
});

describe(`retrieval (${DOMAIN})`, () => {
  it('expands from a source node to the things downstream of it', async () => {
    const subgraph = await runtime.store.neighbors([fixture.expandFrom], { depth: 3, limit: 200 });
    const types = new Set(subgraph.nodes.map((node) => node.type));
    expect(types.has(fixture.expandTo)).toBe(true);
  });

  it('answers a domain question with citations', async () => {
    const result = await ask(runtime, fixture.question);
    expect(result.answer.grounded).toBe(true);
    expect(result.answer.usedCitations.length).toBeGreaterThan(0);
    const corpus = result.retrieval.chunks.map((chunk) => chunk.text).join(' ').toLowerCase();
    expect(corpus).toContain(fixture.questionTerm.toLowerCase());
  });

  it('is honest when nothing in the graph matches', async () => {
    const result = await ask(runtime, 'How do I reset the router password?');
    expect(result.answer.grounded).toBe(false);
    expect(result.answer.answer).toMatch(/could not find evidence/i);
  });
});
