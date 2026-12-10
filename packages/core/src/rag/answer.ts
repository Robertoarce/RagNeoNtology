import type { NodeDTO } from '../store/types.js';
import { stem, tokenize } from '../store/text.js';
import { renderFact, type Fact, type RetrievalResult } from './retrieve.js';
import { createLlm, type ChatMessage, type LlmProvider } from './llm.js';

export interface Citation {
  id: string;
  kind: 'fact' | 'chunk';
  label: string;
  detail?: string;
}

export interface AnswerResult {
  answer: string;
  citations: Citation[];
  usedCitations: string[];
  provider: 'llm' | 'extractive';
  model: string;
  usage?: { promptTokens: number; completionTokens: number };
  latencyMs: number;
  grounded: boolean;
  note?: string;
}

/** Predicates that read well in prose, heaviest first. */
const PROSE_PRIORITY: Record<string, number> = {
  'sg:supplies': 10,
  'sg:affectsSupplier': 10,
  'sg:affectsItem': 9,
  'sg:incorporates': 9,
  'sg:soldTo': 9,
  'sg:affectsFacility': 8,
  'sg:producesItem': 8,
  'sg:requiresItem': 7,
  'sg:placedWith': 7,
  'sg:ordersItem': 7,
  'sg:coversItem': 6,
  'sg:governs': 6,
  'sg:storedAt': 6,
  'sg:raisedAgainst': 6,
  'sg:consumesItem': 6,
  'sg:deliversTo': 5,
  'sg:mitigatedBy': 5,
  'sg:executedAt': 5,
  'sg:inspectsItem': 4,
  'sg:fulfills': 4,
  'sg:demands': 4,
  'sg:usesWorkCenter': 4,
  'sg:approvedFor': 4,
  'sg:boundFor': 4,
  'sg:carriedBy': 3,
  'og:visited': 10,
  'og:orbits': 9,
  'og:aboutBody': 9,
  'og:madeDiscovery': 8,
  'og:operatedBy': 5,
  'og:carried': 5,
  'og:partOf': 4,
};

const EXCLUDED_PREDICATES = new Set([
  'sg:hasBom',
  'sg:hasBomLine',
  'sg:hasPoLine',
  'sg:lineOf',
  'sg:documents',
  'sg:hasChunk',
  'sg:mentions',
]);

const SYSTEM_PROMPT = `You are SupplyGraph, an analyst for a manufacturer's supply chain, procurement and production data.
You answer ONLY from the evidence supplied in the user message.

Rules:
- Cite every factual claim with the bracketed reference of its source: [F1] for a graph fact, [D1] for a document excerpt. Multiple sources may be cited together like [F2][D3].
- Never invent suppliers, items, quantities, dates, prices or people. If the evidence does not contain the answer, say so plainly and name what is missing.
- Prefer the graph facts for structure (who supplies what, what goes into what, what is at risk) and the document excerpts for narrative detail (terms, causes, actions).
- Answer in 110-200 words. Use two or three short bold section labels followed by prose or terse bullets. No preamble, no restating the question, no closing pleasantries.
- Write in the register of an internal operations briefing: specific, calm, decision-oriented.`;

function factSentence(fact: Fact): string {
  return `${fact.subject.label} ${fact.predicateLabel} ${fact.object.label}`;
}

function topFacts(
  facts: Fact[],
  limit: number,
  distances: Record<string, number> = {},
  focusIds: Set<string> = new Set(),
): Fact[] {
  const usable = facts.filter((fact) => !EXCLUDED_PREDICATES.has(fact.predicate));
  const prose = usable.filter((fact) => PROSE_PRIORITY[fact.predicate]);
  const other = usable.filter((fact) => !PROSE_PRIORITY[fact.predicate]);
  const near = (fact: Fact) =>
    Math.min(distances[fact.subject.id] ?? 9, distances[fact.object.id] ?? 9) <= 1;

  // The question names one thing; facts that touch it come first. Proximity
  // alone is not enough, because every entity linked from a passage becomes a
  // seed and they all sit at distance zero.
  const touchesFocus = (fact: Fact) => focusIds.has(fact.subject.id) || focusIds.has(fact.object.id);
  const focused = prose.filter(touchesFocus);
  if (focused.length >= 3) return focused.slice(0, limit);

  const close = prose.filter((fact) => !touchesFocus(fact) && near(fact));
  return [...focused, ...close, ...prose.filter((fact) => !touchesFocus(fact) && !near(fact)), ...other].slice(
    0,
    limit,
  );
}

function byClass(nodes: NodeDTO[], type: string): NodeDTO[] {
  return nodes.filter((node) => node.type === type);
}

function isAny(nodes: NodeDTO[], types: string[]): NodeDTO[] {
  const set = new Set(types);
  return nodes.filter((node) => set.has(node.type));
}

function uniqueLabels(nodes: NodeDTO[], limit = 6): string {
  const labels = [...new Set(nodes.map((node) => node.label))].slice(0, limit);
  if (labels.length <= 2) return labels.join(' and ');
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

function extractSentences(
  text: string,
  hints: string[],
  max = 2,
  questionTerms: string[] = [],
): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 40);
  if (!sentences.length) return [];

  const scored = sentences.map((sentence) => {
    const lower = sentence.toLowerCase();
    const hintScore = hints.reduce((acc, hint) => (lower.includes(hint.toLowerCase()) ? acc + 1 : acc), 0);
    const termScore = questionTerms.reduce(
      (acc, term) => (lower.includes(term) ? acc + 3 : acc),
      0,
    );
    return { sentence, score: hintScore + termScore };
  });
  scored.sort((a, b) => b.score - a.score);

  const picked = scored.filter((entry) => entry.score > 0).slice(0, max);
  if (picked.length) return picked.map((entry) => entry.sentence);
  return sentences.slice(0, max);
}

export function buildContext(retrieval: RetrievalResult): string {
  const factLines = retrieval.facts.map(
    (fact) => `${fact.ref} | ${fact.subject.label} [${fact.subject.classLabel}] | ${fact.predicateLabel} | ${fact.object.label} [${fact.object.classLabel}]`,
  );
  const chunkLines = retrieval.chunks.map(
    (chunk, index) => `D${index + 1} | ${chunk.docTitle} · ${chunk.heading} (${chunk.docType}, ${chunk.date})\n${chunk.text}`,
  );

  return [
    'GRAPH FACTS (subject | predicate | object)',
    factLines.length ? factLines.join('\n') : '(none)',
    '',
    'DOCUMENT EXCERPTS',
    chunkLines.length ? chunkLines.join('\n\n') : '(none)',
  ].join('\n');
}

/** Deterministic answer composed from graph facts and document sentences. */
export function composeExtractiveAnswer(retrieval: RetrievalResult): { answer: string; citations: Citation[]; grounded: boolean } {
  const { facts, chunks, subgraph, entities, distances } = retrieval;
  const nodes = subgraph.nodes;
  const seeded = entities.map((entity) => entity.node);
  const citations: Citation[] = [];

  if (!retrieval.grounded) {
    return {
      answer:
        'I could not find evidence for this question in the knowledge graph or the document corpus. Name a supplier, item, product, order, risk or document that exists in the dataset — for example “Why is the AX-200 build at risk?”.',
      citations: [],
      grounded: false,
    };
  }

  const products = isAny(nodes, ['sg:FinishedGood', 'sg:SemiFinished']);
  const components = byClass(nodes, 'sg:Component');
  const materials = isAny(nodes, ['sg:RawMaterial', 'sg:PackagingMaterial']);
  const customers = byClass(nodes, 'sg:Customer');
  const suppliers = isAny(nodes, ['sg:Supplier', 'sg:StrategicSupplier']);
  const risks = byClass(nodes, 'sg:RiskEvent').filter((risk) => (distances[risk.id] ?? 99) <= 2);

  const wantsStructure =
    /\b(impact|affect|expos|disrupt|shortage|stop|risk|downstream|which products|which customers|where used|used in|revenue|depend|single[- ]?source|concentration|portfolio|coverage)\b/i.test(
      retrieval.question,
    );

  const lines: string[] = [];

  const aliasFocus = entities.filter((entity) => entity.via === 'alias');
  const focusIds = new Set(
    (aliasFocus.length ? aliasFocus : entities.slice(0, 1)).map((entity) => entity.node.id),
  );
  const prose = topFacts(facts, 6, distances, focusIds);
  if (prose.length) {
    lines.push('**What the graph shows**');
    for (const fact of prose) {
      lines.push(`- ${factSentence(fact)} [${fact.ref}]`);
      citations.push({ id: fact.ref, kind: 'fact', label: renderFact(fact) });
    }
  } else {
    lines.push('**What the graph shows**', 'No relationships in the graph match this question directly.');
  }

  const downstream: string[] = [];
  const refFor = (entityId: string): string | undefined => {
    const fact = facts.find((candidate) => candidate.subject.id === entityId || candidate.object.id === entityId);
    return fact?.ref;
  };
  const withRefs = (nodes: NodeDTO[], limit = 5): string => {
    const picked = nodes.slice(0, limit);
    const parts = picked.map((node) => {
      const ref = refFor(node.id);
      return ref ? `${node.label} [${ref}]` : node.label;
    });
    if (nodes.length > limit) parts.push(`and ${nodes.length - limit} more`);
    return parts.join(', ');
  };

  if (products.length) {
    downstream.push(`Affected products on the graph: ${withRefs(products)}.`);
  }
  if (customers.length) {
    downstream.push(`Customer accounts in the reachable structure: ${withRefs(customers)}.`);
  }
  if (components.length && materials.length) {
    downstream.push(
      `The structure passes through ${uniqueLabels(components, 4)} into raw materials (${uniqueLabels(materials, 4)}).`,
    );
  }
  if (suppliers.length) {
    downstream.push(`Suppliers in scope: ${uniqueLabels(suppliers)}.`);
  }
  if (downstream.length && wantsStructure) {
    lines.push('', `**Reach.** ${downstream.join(' ')}`);
  }

  if (risks.length) {
    const riskLines = risks.slice(0, 4).map((risk) => {
      const severity = String(risk.props.severity ?? 'unknown');
      const status = String(risk.props.status ?? 'unknown');
      const ref = refFor(risk.id);
      return `${risk.label} (${severity}, ${status})${ref ? ` [${ref}]` : ''}`;
    });
    lines.push('', `**Risk on record.** ${riskLines.join('; ')}.`);
  }

  const hints = seeded.map((node) => node.label).concat(suppliers.map((node) => node.label));
  const questionTerms = [...new Set(tokenize(retrieval.question).map(stem))].filter((term) => term.length > 3);
  const quotes: string[] = [];
  const perDoc = new Map<string, number>();

  // At most two passages per document: a single contract clause plus its
  // neighbouring scope line often beats three unrelated mentions.
  for (let index = 0; index < chunks.length && quotes.length < 3; index += 1) {
    const chunk = chunks[index]!;
    const used = perDoc.get(chunk.docId) ?? 0;
    if (used >= 2) continue;
    const sentences = extractSentences(chunk.text, hints, 2, questionTerms);
    if (!sentences.length) continue;
    perDoc.set(chunk.docId, used + 1);
    const ref = `D${index + 1}`;
    quotes.push(`${sentences.join(' ')} [${ref}]`);
    citations.push({
      id: ref,
      kind: 'chunk',
      label: `${chunk.docTitle} · ${chunk.heading}`,
      detail: chunk.text.slice(0, 400),
    });
  }
  if (quotes.length) {
    lines.push('', '**From the documents.**');
    for (const quote of quotes) lines.push(`- ${quote}`);
  }

  const grounded = prose.length > 0 || chunks.length > 0;
  if (!grounded) {
    return {
      answer:
        'I could not find evidence for this question in the knowledge graph or the document corpus. Try naming a supplier, item, product, order or risk that exists in the dataset.',
      citations: [],
      grounded: false,
    };
  }

  return { answer: lines.join('\n'), citations, grounded };
}

function usedCitations(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/\[([FD]\d+)\]/g)) found.add(match[1]!);
  return [...found];
}

export interface AnswerOptions {
  llm?: LlmProvider | null;
}

/** Answer the question from the retrieval result, with or without an LLM. */
export async function answerQuestion(
  retrieval: RetrievalResult,
  options: AnswerOptions = {},
): Promise<AnswerResult> {
  const started = Number(process.hrtime.bigint() / 1_000_000n);
  const resolved =
    options.llm !== undefined
      ? {
          llm: options.llm,
          info: {
            configured: !!options.llm,
            provider: options.llm ? 'openai-compatible' : 'extractive',
            model: options.llm?.model ?? 'none',
            reason: undefined as string | undefined,
          },
        }
      : createLlm();
  const llm = resolved.llm;
  const info = resolved.info;

  const extractive = composeExtractiveAnswer(retrieval);

  if (!llm || !extractive.grounded) {
    return {
      answer: extractive.answer,
      citations: extractive.citations,
      usedCitations: usedCitations(extractive.answer),
      provider: 'extractive',
      model: 'rule-based',
      latencyMs: Number(process.hrtime.bigint() / 1_000_000n) - started,
      grounded: extractive.grounded,
      note: info.reason,
    };
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `QUESTION: ${retrieval.question}\n\n${buildContext(retrieval)}` },
  ];

  try {
    const completion = await llm.complete(messages);
    const text = completion.text || extractive.answer;
    return {
      answer: text,
      citations: extractive.citations,
      usedCitations: usedCitations(text),
      provider: 'llm',
      model: completion.model,
      usage: completion.usage,
      latencyMs: Number(process.hrtime.bigint() / 1_000_000n) - started,
      grounded: extractive.grounded,
    };
  } catch (error) {
    return {
      answer: extractive.answer,
      citations: extractive.citations,
      usedCitations: usedCitations(extractive.answer),
      provider: 'extractive',
      model: 'rule-based',
      latencyMs: Number(process.hrtime.bigint() / 1_000_000n) - started,
      grounded: extractive.grounded,
      note: `LLM call failed (${(error as Error).message}). Fell back to the extractive composer.`,
    };
  }
}
