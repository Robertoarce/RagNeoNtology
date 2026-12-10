import {
  CLASS_BY_ID,
  OBJECT_PROPERTY_BY_ID,
  type GraphDataset,
  type GraphEdge,
  type GraphNode,
} from '@supplygraph/ontology';
import { activeDomain, documentChunkClass, documentClass, relationId } from '../domains.js';
import { isSubclassOf } from './ids.js';

export interface SourceSection {
  heading: string;
  text: string;
}

export interface SourceDocument {
  id: string;
  title: string;
  docType: string;
  date: string;
  author: string;
  entities: string[];
  sections: SourceSection[];
}

export interface Chunk {
  id: string;
  docId: string;
  docTitle: string;
  docType: string;
  date: string;
  heading: string;
  text: string;
  orderIndex: number;
  /** Entities declared on the document. */
  declaredEntities: string[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
  subject: string;
}

export interface BuiltDataset extends GraphDataset {
  documents: SourceDocument[];
  chunks: Chunk[];
  issues: ValidationIssue[];
}

const MAX_ALIAS_LENGTH = 40;

/** Words that appear in many labels and would create false mentions. */
const GENERIC_TOKENS = new Set([
  'plant',
  'assembly',
  'drive',
  'unit',
  'controller',
  'pack',
  'assembly',
  'cargo',
  'kit',
  'block',
  'set',
  'line',
  'cell',
  'test',
  'service',
  'export',
  'crate',
  'housing',
  'stator',
  'rotor',
  'battery',
  'gearbox',
  'sensor',
  'magnets',
  'wire',
  'steel',
  'aluminium',
  'magnesium',
  'copper',
]);

function squeeze(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Classes whose labels are authored by humans. Only these contribute single
 * tokens to the alias table — an auto-generated order label like
 * "PO-2026-1041 · MagTech" would otherwise make "MagTech" ambiguous.
 */
const TOKEN_ALIAS_CLASSES = new Set([
  'sg:Supplier',
  'sg:StrategicSupplier',
  'sg:Customer',
  'sg:Carrier',
  'sg:Person',
  'sg:Buyer',
  'sg:Planner',
  'sg:QualityEngineer',
  'sg:RawMaterial',
  'sg:Component',
  'sg:PackagingMaterial',
  'sg:FinishedGood',
  'sg:SemiFinished',
  'sg:Plant',
  'sg:DistributionCenter',
  'sg:Warehouse',
  'sg:WorkCenter',
  'sg:Equipment',
]);

/**
 * Alias table used by entity linking.
 *
 * Every node contributes its full label, its `name` property and its SKU.
 * Human-authored labels additionally contribute distinctive tokens ("MagTech",
 * "Kyoto"), which is how an analyst actually refers to a supplier mid-sentence.
 */
export function buildAliasIndex(nodes: GraphNode[], tokenClasses?: Set<string>): Map<string, string> {
  /** alias -> id -> priority. A full-label match beats a token that happens to appear inside another label. */
  const candidates = new Map<string, Map<string, number>>();
  const add = (alias: string, id: string, priority: number) => {
    const key = squeeze(alias).toLowerCase();
    if (key.length < 4 || key.length > MAX_ALIAS_LENGTH) return;
    if (GENERIC_TOKENS.has(key)) return;
    const byId = candidates.get(key) ?? new Map<string, number>();
    byId.set(id, Math.max(byId.get(id) ?? 0, priority));
    candidates.set(key, byId);
  };

  for (const node of nodes) {
    add(node.label, node.id, 3);
    const name = node.props.name;
    if (typeof name === 'string') add(name, node.id, 2);
    const sku = node.props.sku;
    if (typeof sku === 'string') add(sku, node.id, 3);

    const allowsTokens = tokenClasses ? tokenClasses.has(node.type) : TOKEN_ALIAS_CLASSES.has(node.type);
    if (!allowsTokens) continue;
    const words = node.label.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
    if (words.length > 1) {
      for (const word of words) {
        if (word.length < 5) continue;
        add(word, node.id, 1);
      }
    }
  }

  const index = new Map<string, string>();
  for (const [alias, byId] of candidates) {
    const best = Math.max(...byId.values());
    const winners = [...byId.entries()].filter(([, priority]) => priority === best);
    // Ambiguous aliases at the same priority are dropped rather than guessed.
    if (winners.length === 1) index.set(alias, winners[0]![0]);
  }
  return index;
}

/** Searchable surface form for full-text indexing. */
export function buildSearchText(node: GraphNode, classLabel: string, keywords: string[]): string {
  const parts = [node.label, node.description ?? '', classLabel, ...keywords];
  for (const key of ['name', 'sku', 'country', 'docType', 'criticality', 'status', 'severity']) {
    const value = node.props[key];
    if (typeof value === 'string') parts.push(value);
  }
  return parts.filter(Boolean).join(' \n ');
}


/**
 * Expand a textual mention into chunk -> entity links. Called at seed time and
 * reused for the query, so indexing and retrieval share one definition of what
 * "mentions" means.
 */
export function findMentions(text: string, aliasIndex: Map<string, string>): string[] {
  const haystack = text.toLowerCase();
  const found = new Set<string>();
  for (const [alias, id] of aliasIndex) {
    if (haystack.includes(alias)) found.add(id);
  }
  return [...found];
}

/** Multi-level BOM explosion, materialised as `sg:incorporates` edges. */
function deriveIncorporates(nodes: GraphNode[], edges: GraphEdge[]): GraphEdge[] {
  // Only the supply ontology declares sg:incorporates; other domains skip it.
  if (!OBJECT_PROPERTY_BY_ID.has('sg:incorporates')) return [];
  const bomOfItem = new Map<string, string>();
  for (const edge of edges) {
    if (edge.rel === 'sg:hasBom') bomOfItem.set(edge.from, edge.to);
  }
  const bomLines = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.rel !== 'sg:hasBomLine') continue;
    const list = bomLines.get(edge.from) ?? [];
    list.push(edge.to);
    bomLines.set(edge.from, list);
  }
  const lineItem = new Map<string, string>();
  for (const edge of edges) {
    if (edge.rel === 'sg:requiresItem') lineItem.set(edge.from, edge.to);
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const directChildren = (itemId: string): string[] => {
    const bom = bomOfItem.get(itemId);
    if (!bom) return [];
    return (bomLines.get(bom) ?? []).map((line) => lineItem.get(line)).filter((v): v is string => !!v);
  };

  const derived: GraphEdge[] = [];
  for (const node of nodes) {
    if (!bomOfItem.has(node.id)) continue;
    const seen = new Map<string, number>();
    const queue: Array<{ id: string; depth: number }> = directChildren(node.id).map((id) => ({ id, depth: 1 }));
    while (queue.length) {
      const { id, depth } = queue.shift()!;
      if (depth > 6) continue;
      if (id === node.id) continue;
      if (!seen.has(id) || (seen.get(id) ?? 99) > depth) {
        seen.set(id, depth);
        for (const child of directChildren(id)) queue.push({ id: child, depth: depth + 1 });
      }
    }
    for (const [target, depth] of seen) {
      const targetNode = nodeById.get(target);
      if (!targetNode) continue;
      if (!isSubclassOf(targetNode.type, 'sg:Material')) continue;
      derived.push({ from: node.id, rel: 'sg:incorporates', to: target, props: { depth } });
    }
  }
  return derived;
}

function validate(nodes: GraphNode[], edges: GraphEdge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const byId = new Map<string, GraphNode>();
  for (const node of nodes) {
    if (byId.has(node.id)) {
      issues.push({ severity: 'error', subject: node.id, message: 'Duplicate node id' });
      continue;
    }
    byId.set(node.id, node);
    const cls = CLASS_BY_ID.get(node.type);
    if (!cls) {
      issues.push({ severity: 'error', subject: node.id, message: `Unknown class ${node.type}` });
      continue;
    }
    if (cls.abstract) {
      issues.push({ severity: 'error', subject: node.id, message: `Class ${node.type} is abstract and cannot be instantiated` });
    }
    for (const required of cls.requiredProps ?? []) {
      const value = node.props[required];
      if (value === undefined || value === null || value === '') {
        issues.push({ severity: 'error', subject: node.id, message: `Missing required property "${required}" for ${cls.label}` });
      }
    }
  }

  const seenEdges = new Set<string>();
  for (const edge of edges) {
    const prop = OBJECT_PROPERTY_BY_ID.get(edge.rel);
    if (!prop) {
      issues.push({ severity: 'error', subject: `${edge.from}->${edge.to}`, message: `Unknown relation ${edge.rel}` });
      continue;
    }
    const key = `${edge.from}|${edge.rel}|${edge.to}`;
    if (seenEdges.has(key)) {
      issues.push({ severity: 'warning', subject: key, message: 'Duplicate edge' });
      continue;
    }
    seenEdges.add(key);

    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from) {
      issues.push({ severity: 'error', subject: edge.from, message: `Edge source does not exist (${edge.rel})` });
      continue;
    }
    if (!to) {
      issues.push({ severity: 'error', subject: edge.to, message: `Edge target does not exist (${edge.rel})` });
      continue;
    }
    if (!isSubclassOf(from.type, prop.domain)) {
      issues.push({
        severity: 'error',
        subject: key,
        message: `Domain violation: ${from.type} is not a ${prop.domain} (relation ${edge.rel})`,
      });
    }
    if (!isSubclassOf(to.type, prop.range)) {
      issues.push({
        severity: 'error',
        subject: key,
        message: `Range violation: ${to.type} is not a ${prop.range} (relation ${edge.rel})`,
      });
    }
  }
  return issues;
}

/** Build the complete graph + retrieval corpus from the source modules. */
export function buildDataset(): BuiltDataset {
  const domain = activeDomain();
  const documents: SourceDocument[] = domain.documents.map((doc) => ({ ...doc, entities: [...doc.entities] }));

  const baseNodes: GraphNode[] = domain.nodes;
  const baseEdges: GraphEdge[] = [...domain.edges];

  const derivedEdges = deriveIncorporates(baseNodes, baseEdges);

  const chunkNodes: GraphNode[] = [];
  const chunkEdges: GraphEdge[] = [];
  const chunks: Chunk[] = [];
  const docNodes: GraphNode[] = [];

  for (const doc of documents) {
    docNodes.push({
      id: doc.id,
      type: documentClass(),
      label: doc.title,
      description: `${doc.docType} · ${doc.date}`,
      props: { name: doc.title, docType: doc.docType, date: doc.date, author: doc.author, status: 'published' },
    });
    for (const entityId of doc.entities) {
      chunkEdges.push({ from: doc.id, rel: relationId('documents'), to: entityId });
    }
    doc.sections.forEach((section, index) => {
      const chunkId = `${doc.id}-c${index + 1}`;
      chunks.push({
        id: chunkId,
        docId: doc.id,
        docTitle: doc.title,
        docType: doc.docType,
        date: doc.date,
        heading: section.heading,
        text: section.text,
        orderIndex: index + 1,
        declaredEntities: doc.entities,
      });
      chunkNodes.push({
        id: chunkId,
        type: documentChunkClass(),
        label: `${doc.title} · ${section.heading}`,
        description: section.text.slice(0, 180),
        props: {
          name: section.heading,
          section: section.heading,
          orderIndex: index + 1,
          docType: doc.docType,
          date: doc.date,
          status: 'indexed',
        },
      });
      chunkEdges.push({ from: doc.id, rel: relationId('hasChunk'), to: chunkId });
    });
  }

  const nodes = [...baseNodes, ...docNodes, ...chunkNodes];
  const edges = [...baseEdges, ...derivedEdges, ...chunkEdges];

  return { nodes, edges, documents, chunks, issues: validate(nodes, edges) };
}

/** Chunk text plus heading, used by the chunk full-text index. */
export function chunkSearchText(chunk: Chunk): string {
  return `${chunk.heading}\n${chunk.text}`;
}
