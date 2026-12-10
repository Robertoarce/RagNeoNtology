import type { GraphStore, NodeDTO, SubgraphDTO } from './store/types.js';
import { documentClassIds } from './domains.js';

export interface ProductExposure {
  product: NodeDTO;
  revenueAtRiskEur: number;
  annualVolume: number;
  path: string[];
}

export interface ImpactAnalysis {
  seed: NodeDTO;
  subgraph: SubgraphDTO;
  materials: NodeDTO[];
  components: NodeDTO[];
  products: ProductExposure[];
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

const EXCLUDED = documentClassIds();

/**
 * Classes that belong in an exposure picture. Structural join objects (BOM
 * lines, PO lines) are skipped: the materialised `incorporates` edge already
 * shortcuts them, so the graph stays readable without losing reachability.
 */
const EXPOSURE_CLASSES = [
  'sg:Supplier',
  'sg:StrategicSupplier',
  'sg:RawMaterial',
  'sg:Component',
  'sg:PackagingMaterial',
  'sg:FinishedGood',
  'sg:SemiFinished',
  'sg:Customer',
  'sg:RiskEvent',
  'sg:Plant',
  'sg:Facility',
];

function revenueOf(node: NodeDTO): number {
  const price = Number(node.props.unitPrice ?? 0);
  const volume = Number(node.props.annualVolume ?? 0);
  return price * volume;
}

function bfsPath(subgraph: SubgraphDTO, fromId: string, toId: string): string[] {
  const adjacency = new Map<string, string[]>();
  const RELATIONS = new Set([
    'sg:incorporates',
    'sg:requiresItem',
    'sg:supplies',
    'sg:soldTo',
    'sg:affectsSupplier',
    'sg:affectsItem',
    'sg:consumesItem',
    'sg:producesItem',
  ]);
  const link = (from: string, to: string) => {
    adjacency.set(from, [...(adjacency.get(from) ?? []), to]);
  };
  // Traverse both directions: `incorporates` points product -> material, but a
  // path from a supplier has to walk material -> product.
  for (const edge of subgraph.edges) {
    if (!RELATIONS.has(edge.rel)) continue;
    link(edge.source, edge.target);
    link(edge.target, edge.source);
  }
  const prev = new Map<string, string>();
  const queue = [fromId];
  const seen = new Set([fromId]);
  while (queue.length) {
    const current = queue.shift()!;
    if (current === toId) break;
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      prev.set(next, current);
      queue.push(next);
    }
  }
  if (!seen.has(toId)) return [];
  const path = [toId];
  let cursor = toId;
  while (cursor !== fromId) {
    const parent = prev.get(cursor);
    if (!parent) return [];
    path.unshift(parent);
    cursor = parent;
  }
  return path;
}

/**
 * Everything downstream of a supplier or material: the items it feeds, the
 * products those items end up in, the customers buying them and the open risks.
 * This is the graph query that a relational schema makes painful and a
 * knowledge graph makes natural.
 */
export async function impactAnalysis(store: GraphStore, seedId: string): Promise<ImpactAnalysis | null> {
  const seed = await store.getNode(seedId);
  if (!seed) return null;

  const subgraph = await store.neighbors([seedId], {
    depth: 3,
    limit: 160,
    includeClasses: EXPOSURE_CLASSES,
    excludeClasses: EXCLUDED,
  });
  const nodes = subgraph.nodes;
  const materials = nodes.filter((node) => node.type === 'sg:RawMaterial' || node.type === 'sg:PackagingMaterial');
  const components = nodes.filter((node) => node.type === 'sg:Component');
  const products = nodes
    .filter((node) => node.type === 'sg:FinishedGood' || node.type === 'sg:SemiFinished')
    .map((product) => ({
      product,
      revenueAtRiskEur: Math.round(revenueOf(product)),
      annualVolume: Number(product.props.annualVolume ?? 0),
      path: bfsPath(subgraph, seedId, product.id),
    }))
    .sort((a, b) => b.revenueAtRiskEur - a.revenueAtRiskEur);
  const customers = nodes.filter((node) => node.type === 'sg:Customer');
  const risks = nodes.filter((node) => node.type === 'sg:RiskEvent');
  const orders = nodes.filter(
    (node) => node.type === 'sg:PurchaseOrder' || node.type === 'sg:ProductionOrder',
  );

  return {
    seed,
    subgraph,
    materials,
    components,
    products,
    customers,
    risks,
    orders,
    metrics: {
      materialsAffected: materials.length + components.length,
      productsAffected: products.length,
      customersExposed: customers.length,
      revenueAtRiskEur: products.reduce((acc, item) => acc + item.revenueAtRiskEur, 0),
      openRisks: risks.filter((risk) => risk.props.status === 'open').length,
    },
  };
}

export interface SingleSourceRow {
  item: NodeDTO;
  suppliers: NodeDTO[];
  products: NodeDTO[];
  customers: NodeDTO[];
  revenueAtRiskEur: number;
  criticality: string;
}

/**
 * Items flagged `singleSource` in the master data, joined to the products and
 * customers they eventually reach.
 */
export async function singleSourceExposure(store: GraphStore): Promise<SingleSourceRow[]> {
  const [raw, components] = await Promise.all([
    store.listByClass('sg:RawMaterial', 500),
    store.listByClass('sg:Component', 500),
  ]);
  const flagged = [...raw, ...components].filter((item) => item.props.singleSource === true);

  const rows: SingleSourceRow[] = [];
  for (const item of flagged) {
    const [supplierGraph, downstream] = await Promise.all([
      store.neighbors([item.id], { depth: 1, limit: 30, includeClasses: ['sg:Supplier', 'sg:StrategicSupplier'] }),
      store.neighbors([item.id], { depth: 3, limit: 120, excludeClasses: EXCLUDED }),
    ]);
    const products = downstream.nodes.filter(
      (node) => node.type === 'sg:FinishedGood' || node.type === 'sg:SemiFinished',
    );
    const customers = downstream.nodes.filter((node) => node.type === 'sg:Customer');
    rows.push({
      item,
      suppliers: supplierGraph.nodes.filter((node) => node.type === 'sg:Supplier' || node.type === 'sg:StrategicSupplier'),
      products,
      customers,
      revenueAtRiskEur: products.reduce((acc, product) => acc + revenueOf(product), 0),
      criticality: String(item.props.criticality ?? 'unknown'),
    });
  }
  return rows.sort((a, b) => b.revenueAtRiskEur - a.revenueAtRiskEur);
}

export interface SupplierConcentrationRow {
  supplier: NodeDTO;
  itemCount: number;
  annualSpendEur: number;
  openRisks: number;
  riskScore: number;
  onTimeDeliveryPct: number;
}

/** Spend concentration and risk per supplier, the classic category-management view. */
export async function supplierConcentration(store: GraphStore): Promise<SupplierConcentrationRow[]> {
  const suppliers = await store.listAllEntities(1000);
  const supplierNodes = suppliers.filter(
    (node) => node.type === 'sg:Supplier' || node.type === 'sg:StrategicSupplier',
  );

  const rows: SupplierConcentrationRow[] = [];
  for (const supplier of supplierNodes) {
    const graph = await store.neighbors([supplier.id], { depth: 1, limit: 60, excludeClasses: EXCLUDED });
    const items = graph.nodes.filter(
      (node) => node.type === 'sg:RawMaterial' || node.type === 'sg:Component' || node.type === 'sg:PackagingMaterial',
    );
    const risks = graph.nodes.filter((node) => node.type === 'sg:RiskEvent');
    rows.push({
      supplier,
      itemCount: items.length,
      annualSpendEur: Number(supplier.props.spendEur ?? 0),
      openRisks: risks.filter((risk) => risk.props.status === 'open').length,
      riskScore: Number(supplier.props.riskScore ?? 0),
      onTimeDeliveryPct: Number(supplier.props.onTimeDeliveryPct ?? 0),
    });
  }
  return rows.sort((a, b) => b.annualSpendEur - a.annualSpendEur);
}
