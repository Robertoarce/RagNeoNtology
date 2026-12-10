import type {
  ClassGroup,
  DatatypePropertyDef,
  ObjectPropertyDef,
  OntologyClass,
} from '@supplygraph/ontology';

export type { ClassGroup, DatatypePropertyDef, ObjectPropertyDef, OntologyClass };

export interface NodeDTO {
  id: string;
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
  rel: string;
  type: string;
  label: string;
  derived?: boolean;
  weight?: number;
}

export interface Subgraph {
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
  score: number;
  ranks: { vector?: number; lexical?: number; mention?: number; coverage?: number };
  mentions: Array<{ id: string; label: string }>;
}

export interface Health {
  ok: boolean;
  backend: 'neo4j' | 'memory';
  warning?: string;
  neo4j: { ok: boolean; backend: string; error?: string };
  embedder: { name: string; dimensions: number };
  llm: { configured: boolean; provider: string; model: string; reason?: string };
  stats: { nodes: number; edges: number; documents: number; chunks: number; seededAt?: string };
  ontology: { classes: number; objectProperties: number; datatypeProperties: number; version: string };
}

export interface Stats {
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

export interface Layer {
  id: string;
  label: string;
  description: string;
  classCount: number;
}

export interface GraphPayload extends Subgraph {
  layer: string;
  meta: { mode?: string; label?: string; description?: string; seeds?: string[]; reason?: string };
}

export interface OntologyPayload {
  title: string;
  version: string;
  namespace: string;
  dataNamespace: string;
  description: string;
  classes: OntologyClass[];
  objectProperties: ObjectPropertyDef[];
  datatypeProperties: DatatypePropertyDef[];
}

export interface NodeDetail {
  node: NodeDTO;
  relations: Array<{
    rel: string;
    label: string;
    direction: 'out' | 'in';
    other: { id: string; label: string; type: string; classLabel: string } | null;
  }>;
}

export interface FactDTO {
  ref: string;
  predicate: string;
  predicateLabel: string;
  weight: number;
  subject: { id: string; label: string; type: string; classLabel: string };
  object: { id: string; label: string; type: string; classLabel: string };
}

export interface Citation {
  id: string;
  kind: 'fact' | 'chunk';
  label: string;
  detail?: string;
}

export interface AskPayload {
  question: string;
  answer: {
    text: string;
    citations: Citation[];
    usedCitations: string[];
    provider: 'llm' | 'extractive';
    model: string;
    latencyMs: number;
    grounded: boolean;
    note?: string;
  };
  retrieval: {
    entities: Array<{
      id: string;
      label: string;
      type: string;
      classLabel: string;
      group: ClassGroup;
      score: number;
      via: 'alias' | 'fulltext' | 'chunk-mention' | 'expansion';
    }>;
    chunks: ChunkDTO[];
    facts: FactDTO[];
    subgraph: Subgraph;
    timings: { link: number; chunks: number; expand: number; total: number };
    stats: {
      aliasMatches: number;
      fulltextMatches: number;
      vectorCandidates: number;
      lexicalCandidates: number;
      graphNodes: number;
      graphEdges: number;
    };
  };
  totalMs: number;
  backend: string;
}

export interface ImpactPayload {
  seed: NodeDTO;
  subgraph: Subgraph;
  materials: NodeDTO[];
  components: NodeDTO[];
  products: Array<{ product: NodeDTO; revenueAtRiskEur: number; annualVolume: number; path: string[] }>;
  customers: NodeDTO[];
  risks: NodeDTO[];
  orders: NodeDTO[];
  metrics: {
    materialsAffected: number;
    productsAffected: number;
    customersExposed: number;
    revenueAtRiskEur: number;
    openRisks: number;
  };
}

export interface ExposureRow {
  item: NodeDTO;
  suppliers: NodeDTO[];
  products: NodeDTO[];
  customers: NodeDTO[];
  revenueAtRiskEur: number;
  criticality: string;
}

export interface ConcentrationRow {
  supplier: NodeDTO;
  itemCount: number;
  annualSpendEur: number;
  openRisks: number;
  riskScore: number;
  onTimeDeliveryPct: number;
}

export interface DocumentSummary {
  id: string;
  title: string;
  docType: string;
  date: string;
  author: string;
  chunkCount: number;
  entityIds: string[];
}

export interface DocumentDetail {
  document: DocumentSummary;
  node?: NodeDTO;
  chunks: Array<{
    id: string;
    heading: string;
    text: string;
    orderIndex: number;
    mentions: Array<{ id: string; label: string }>;
  }>;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const text = await response.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Unexpected response from ${path}: ${text.slice(0, 200)}`);
  }
  if (!response.ok) {
    const message = (payload as { error?: string }).error ?? `Request failed with ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

export const api = {
  health: () => request<Health>('/api/health'),
  stats: () => request<Stats>('/api/stats'),
  layers: () => request<Layer[]>('/api/layers'),
  ontology: () => request<OntologyPayload>('/api/ontology'),
  graph: (layer: string, q?: string) =>
    request<GraphPayload>(`/api/graph?layer=${encodeURIComponent(layer)}${q ? `&q=${encodeURIComponent(q)}` : ''}`),
  neighbors: (ids: string[], depth = 1) =>
    request<Subgraph>(`/api/neighbors?ids=${encodeURIComponent(ids.join(','))}&depth=${depth}`),
  node: (id: string) => request<NodeDetail>(`/api/node/${encodeURIComponent(id)}`),
  path: (from: string, to: string) =>
    request<{ path: NodeDTO[] | null }>(
      `/api/path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
  search: (q: string) =>
    request<{ hits: Array<{ node: NodeDTO; score: number }> }>(`/api/search?q=${encodeURIComponent(q)}`),
  documents: () => request<{ documents: DocumentSummary[] }>('/api/documents'),
  document: (id: string) => request<DocumentDetail>(`/api/documents/${encodeURIComponent(id)}`),
  ask: (question: string, signal?: AbortSignal) =>
    request<AskPayload>('/api/ask', { method: 'POST', body: JSON.stringify({ question }), signal }),
  impact: (id: string) => request<ImpactPayload>(`/api/impact?id=${encodeURIComponent(id)}`),
  exposure: () => request<{ rows: ExposureRow[] }>('/api/exposure'),
  concentration: () => request<{ rows: ConcentrationRow[] }>('/api/concentration'),
  suggestions: () => request<{ suggestions: string[] }>('/api/suggestions'),
  domain: () => request<DomainPayload>('/api/domain'),
  domainDirectory: () => request<{ domains: GatewayDomain[] }>('/api/gateway/domains'),
  kitchenOverview: () => request<KitchenOverview>('/api/kitchen/overview'),
  kitchenImpact: (id: string) => request<KitchenImpact>(`/api/kitchen/impact?id=${encodeURIComponent(id)}`),
  orbitOverview: () => request<OrbitOverview>('/api/orbit/overview'),
  orbitBody: (id: string) => request<OrbitBodyDetail>(`/api/orbit/body?id=${encodeURIComponent(id)}`),
  kitchenShopping: (occasionId: string) =>
    request<{ lines: ShoppingLine[] }>(`/api/kitchen/shopping?occasion=${encodeURIComponent(occasionId)}`),
};

// ─── domain config ──────────────────────────────────────────────────────────

export interface DomainPayload {
  id: 'supply' | 'baking' | 'orbit';
  brand: { name: string; tagline: string; subtitle: string };
  copy: {
    heroTitle: string;
    heroBody: string;
    sampleQuestion: string;
    searchPlaceholder: string;
    graphTitle: string;
    insightsTitle: string;
    insightsKicker: string;
    badge: string;
    askPlaceholder: string;
    aliasExample: string;
  };
  suggestions: string[];
  layers: Array<{ id: string; label: string; description: string }>;
  insightsKind: 'supply' | 'baking' | 'orbit';
}

export interface GatewayDomain {
  id: 'baking' | 'supply' | 'orbit';
  label: string;
  blurb: string;
  port: number;
  color: string;
  backend: 'neo4j' | 'memory';
  online: boolean;
  active?: boolean;
  nodes?: number;
  classes?: number;
}

// ─── baking insights ────────────────────────────────────────────────────────

export interface KitchenSource {
  ingredient: NodeDTO;
  recipeCount: number;
  allergens: string[];
  inPantry: boolean;
}

export interface SubstitutionRow {
  ingredient: NodeDTO;
  substitutes: NodeDTO[];
  usedIn: number;
  addsAllergens: string[];
  inPantry: boolean;
}

export interface SafetyRow {
  person: NodeDTO;
  avoids: NodeDTO[];
  safe: NodeDTO[];
  unsafe: NodeDTO[];
}

export interface KitchenOverview {
  sources: KitchenSource[];
  occasions: NodeDTO[];
  substitutions: SubstitutionRow[];
  safety: SafetyRow[];
}

export interface KitchenImpact {
  seed: NodeDTO;
  subgraph: Subgraph;
  recipes: Array<{ recipe: NodeDTO; path: string[] }>;
  occasions: NodeDTO[];
  people: NodeDTO[];
  allergens: NodeDTO[];
  substitutions: NodeDTO[];
  metrics: {
    recipesAffected: number;
    servingsAffected: number;
    peopleAffected: number;
    allergensInvolved: number;
    substitutesAvailable: number;
  };
}

export interface ShoppingLine {
  ingredient: NodeDTO;
  quantity: number;
  unit: string;
  shop: string;
}
// ─── orbit insights ─────────────────────────────────────────────────────────

export interface OrbitBodyRow {
  body: NodeDTO;
  moons: number;
  missions: number;
  discoveries: number;
}

export interface AgencyCoverage {
  agency: NodeDTO;
  missions: number;
  bodies: NodeDTO[];
}

export interface OrbitOverview {
  bodies: OrbitBodyRow[];
  agencies: AgencyCoverage[];
  activeMissions: number;
  totalMissions: number;
  totalDiscoveries: number;
}

export interface OrbitBodyDetail {
  body: NodeDTO;
  subgraph: Subgraph;
  parent: NodeDTO | null;
  moons: NodeDTO[];
  missions: NodeDTO[];
  discoveries: NodeDTO[];
  agencies: NodeDTO[];
  metrics: {
    moons: number;
    missions: number;
    discoveries: number;
    agencies: number;
    distanceAu: number;
  };
}