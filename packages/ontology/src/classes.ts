import type { OntologyClass } from './schema.js';

/**
 * Class hierarchy for the SupplyGraph ontology.
 *
 * Modelled after the vocabulary used in practice by procurement and production
 * teams (SCOR-style planning/sourcing/making/delivering, ISA-95 equipment and
 * order objects, GS1-style item identification), trimmed to what a supply chain
 * RAG assistant actually needs to reason over.
 */
export const CLASSES: OntologyClass[] = [
  // ─── root ────────────────────────────────────────────────────────────────
  {
    id: 'sg:Entity',
    label: 'Entity',
    comment: 'Root class of the SupplyGraph ontology. Every node in the graph is an sg:Entity.',
    abstract: true,
    group: 'knowledge',
    shape: 'ellipse',
    order: 0,
  },

  // ─── parties ─────────────────────────────────────────────────────────────
  {
    id: 'sg:Party',
    label: 'Party',
    comment: 'An economic actor that can enter into supply, purchase or logistics agreements.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'party',
    shape: 'round-rectangle',
    order: 10,
  },
  {
    id: 'sg:Organization',
    label: 'Organization',
    comment: 'A legally registered organization participating in the supply network.',
    parent: 'sg:Party',
    abstract: true,
    group: 'party',
    shape: 'round-rectangle',
    order: 11,
  },
  {
    id: 'sg:Supplier',
    label: 'Supplier',
    comment:
      'An external organization that provides materials, components or services to a plant. Suppliers are the primary source of upstream supply risk.',
    parent: 'sg:Organization',
    group: 'party',
    shape: 'round-rectangle',
    keywords: ['vendor', 'provider', 'source', 'supply base'],
    requiredProps: ['name', 'country', 'status'],
    order: 12,
  },
  {
    id: 'sg:StrategicSupplier',
    label: 'Strategic Supplier',
    comment:
      'A supplier on a multi-year agreement with a strategic classification (high spend, low substitutability or joint development).',
    parent: 'sg:Supplier',
    group: 'party',
    shape: 'round-rectangle',
    order: 13,
  },
  {
    id: 'sg:Customer',
    label: 'Customer',
    comment: 'An external organization that buys finished goods from the company.',
    parent: 'sg:Organization',
    group: 'party',
    shape: 'round-rectangle',
    keywords: ['client', 'account', 'OEM'],
    requiredProps: ['name', 'country'],
    order: 14,
  },
  {
    id: 'sg:Carrier',
    label: 'Carrier',
    comment: 'A logistics service provider moving shipments between facilities and customers.',
    parent: 'sg:Organization',
    group: 'logistics',
    shape: 'round-rectangle',
    keywords: ['freight forwarder', '3PL', 'logistics'],
    order: 15,
  },
  {
    id: 'sg:Person',
    label: 'Person',
    comment: 'An internal employee with a role in the source-to-pay or plan-to-produce process.',
    parent: 'sg:Party',
    group: 'party',
    shape: 'ellipse',
    order: 16,
  },
  {
    id: 'sg:Buyer',
    label: 'Buyer',
    comment: 'A procurement specialist who issues purchase orders and manages supplier relationships.',
    parent: 'sg:Person',
    group: 'party',
    shape: 'ellipse',
    keywords: ['purchaser', 'category manager', 'sourcing'],
    order: 17,
  },
  {
    id: 'sg:Planner',
    label: 'Planner',
    comment: 'A production or demand planner who sequences manufacturing orders and balances capacity.',
    parent: 'sg:Person',
    group: 'party',
    shape: 'ellipse',
    keywords: ['mrp', 'scheduler'],
    order: 18,
  },
  {
    id: 'sg:QualityEngineer',
    label: 'Quality Engineer',
    comment: 'An engineer responsible for incoming inspection, non-conformance handling and supplier quality.',
    parent: 'sg:Person',
    group: 'party',
    shape: 'ellipse',
    keywords: ['quality', 'SQE', 'inspector'],
    order: 19,
  },

  // ─── items ───────────────────────────────────────────────────────────────
  {
    id: 'sg:Item',
    label: 'Item',
    comment: 'Anything that can be bought, stocked, machined or sold. The abstraction shared by materials and products.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'item',
    shape: 'hexagon',
    order: 20,
  },
  {
    id: 'sg:Material',
    label: 'Material',
    comment: 'A purchased input consumed by manufacturing: raw material, component or packaging.',
    parent: 'sg:Item',
    abstract: true,
    group: 'item',
    shape: 'hexagon',
    keywords: ['part', 'input', 'commodity'],
    order: 21,
  },
  {
    id: 'sg:RawMaterial',
    label: 'Raw Material',
    comment: 'A commodity or semi-finished stock that is transformed rather than assembled, e.g. alloy, magnet, wire.',
    parent: 'sg:Material',
    group: 'item',
    shape: 'hexagon',
    keywords: ['commodity', 'stock', 'alloy'],
    requiredProps: ['sku', 'unit', 'criticality'],
    order: 22,
  },
  {
    id: 'sg:Component',
    label: 'Component',
    comment: 'An engineered sub-assembly procured or built in-house and mounted into a product.',
    parent: 'sg:Material',
    group: 'item',
    shape: 'hexagon',
    keywords: ['sub-assembly', 'assembly', 'module'],
    requiredProps: ['sku', 'unit', 'criticality'],
    order: 23,
  },
  {
    id: 'sg:PackagingMaterial',
    label: 'Packaging Material',
    comment: 'Consumable packaging such as crates, foam inserts and labels.',
    parent: 'sg:Material',
    group: 'item',
    shape: 'hexagon',
    order: 24,
  },
  {
    id: 'sg:Product',
    label: 'Product',
    comment: 'An item sold to customers, produced from a bill of materials.',
    parent: 'sg:Item',
    abstract: true,
    group: 'item',
    shape: 'round-hexagon',
    keywords: ['sku', 'article'],
    order: 25,
  },
  {
    id: 'sg:FinishedGood',
    label: 'Finished Good',
    comment: 'A saleable end product shipped to customers.',
    parent: 'sg:Product',
    group: 'item',
    shape: 'round-hexagon',
    keywords: ['end product', 'FG'],
    requiredProps: ['sku', 'unit'],
    order: 26,
  },
  {
    id: 'sg:SemiFinished',
    label: 'Semi-Finished Good',
    comment: 'An intermediate product held in stock and used inside other products or sold as a service part.',
    parent: 'sg:Product',
    group: 'item',
    shape: 'round-hexagon',
    keywords: ['SFG', 'intermediate', 'service kit'],
    order: 27,
  },

  // ─── facilities & resources ──────────────────────────────────────────────
  {
    id: 'sg:Facility',
    label: 'Facility',
    comment: 'A physical site: plant, distribution centre or warehouse.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'facility',
    shape: 'diamond',
    keywords: ['site', 'location'],
    order: 30,
  },
  {
    id: 'sg:Plant',
    label: 'Plant',
    comment: 'A manufacturing site that hosts work centres and executes production orders.',
    parent: 'sg:Facility',
    group: 'facility',
    shape: 'diamond',
    keywords: ['factory', 'manufacturing site'],
    requiredProps: ['name', 'country'],
    order: 31,
  },
  {
    id: 'sg:DistributionCenter',
    label: 'Distribution Center',
    comment: 'A finished-goods buffer that serves customer regions.',
    parent: 'sg:Facility',
    group: 'facility',
    shape: 'diamond',
    keywords: ['DC', 'hub'],
    requiredProps: ['name', 'country'],
    order: 32,
  },
  {
    id: 'sg:Warehouse',
    label: 'Warehouse',
    comment: 'A storage site for components, spare parts or raw material.',
    parent: 'sg:Facility',
    group: 'facility',
    shape: 'diamond',
    order: 33,
  },
  {
    id: 'sg:WorkCenter',
    label: 'Work Center',
    comment: 'A capacity unit inside a plant (line, cell, machine group) where operations are executed.',
    parent: 'sg:Entity',
    group: 'production',
    shape: 'octagon',
    keywords: ['line', 'cell', 'machine', 'resource'],
    requiredProps: ['name'],
    order: 34,
  },
  {
    id: 'sg:Equipment',
    label: 'Equipment',
    comment: 'An individual machine inside a work centre.',
    parent: 'sg:Entity',
    group: 'production',
    shape: 'octagon',
    order: 35,
  },

  // ─── engineering ─────────────────────────────────────────────────────────
  {
    id: 'sg:EngineeringObject',
    label: 'Engineering Object',
    comment: 'Engineering master data describing how a product is defined and built.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'production',
    shape: 'rectangle',
    order: 40,
  },
  {
    id: 'sg:BillOfMaterials',
    label: 'Bill of Materials',
    comment: 'A versioned list of the components and materials required to build one unit of a product.',
    parent: 'sg:EngineeringObject',
    group: 'production',
    shape: 'rectangle',
    keywords: ['BOM', 'structure', 'recipe'],
    requiredProps: ['version'],
    order: 41,
  },
  {
    id: 'sg:BOMLine',
    label: 'BOM Line',
    comment: 'One line of a bill of materials: an item, its quantity per parent unit and its scrap factor.',
    parent: 'sg:EngineeringObject',
    group: 'production',
    shape: 'rectangle',
    keywords: ['structure line'],
    requiredProps: ['quantity'],
    order: 42,
  },
  {
    id: 'sg:Routing',
    label: 'Routing',
    comment: 'The ordered sequence of operations used to manufacture an item.',
    parent: 'sg:EngineeringObject',
    group: 'production',
    shape: 'rectangle',
    keywords: ['process plan', 'sequence'],
    order: 43,
  },
  {
    id: 'sg:Operation',
    label: 'Operation',
    comment: 'A single manufacturing step in a routing, executed at a work centre with a standard time.',
    parent: 'sg:EngineeringObject',
    group: 'production',
    shape: 'rectangle',
    keywords: ['step', 'work instruction'],
    order: 44,
  },
  {
    id: 'sg:EngineeringChange',
    label: 'Engineering Change',
    comment: 'A formal change notice altering a BOM, routing or specification.',
    parent: 'sg:EngineeringObject',
    group: 'production',
    shape: 'rectangle',
    keywords: ['ECN', 'ECO', 'change request'],
    order: 45,
  },

  // ─── procurement ─────────────────────────────────────────────────────────
  {
    id: 'sg:ProcurementObject',
    label: 'Procurement Object',
    comment: 'A document or record in the source-to-pay process.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'procurement',
    shape: 'rectangle',
    order: 50,
  },
  {
    id: 'sg:Requisition',
    label: 'Purchase Requisition',
    comment: 'An internal request to buy material, approved before sourcing starts.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['PR', 'demand', 'requirement'],
    requiredProps: ['status'],
    order: 51,
  },
  {
    id: 'sg:Rfq',
    label: 'Request for Quotation',
    comment: 'A formal request sent to candidate suppliers to price a scope of supply.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['RFQ', 'tender', 'bid'],
    order: 52,
  },
  {
    id: 'sg:SupplierQuote',
    label: 'Supplier Quote',
    comment: 'A supplier response to an RFQ with price, lead time and validity.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['offer', 'quotation', 'bid'],
    order: 53,
  },
  {
    id: 'sg:SupplyAgreement',
    label: 'Supply Agreement',
    comment: 'A negotiated contract governing price, lead time, capacity and quality obligations with a supplier.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['contract', 'frame agreement', 'LTA'],
    requiredProps: ['effectiveDate', 'status'],
    order: 54,
  },
  {
    id: 'sg:PurchaseOrder',
    label: 'Purchase Order',
    comment: 'A binding order to a supplier for one or more items, with delivery dates and destinations.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['PO', 'order'],
    requiredProps: ['status', 'orderDate'],
    order: 55,
  },
  {
    id: 'sg:PurchaseOrderLine',
    label: 'Purchase Order Line',
    comment: 'A single item, quantity and price on a purchase order.',
    parent: 'sg:ProcurementObject',
    group: 'procurement',
    shape: 'rectangle',
    keywords: ['PO line', 'schedule line'],
    requiredProps: ['quantity'],
    order: 56,
  },

  // ─── production ──────────────────────────────────────────────────────────
  {
    id: 'sg:ProductionObject',
    label: 'Production Object',
    comment: 'A record produced by the plan-to-produce process.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'production',
    shape: 'round-rectangle',
    order: 60,
  },
  {
    id: 'sg:ProductionPlan',
    label: 'Production Plan',
    comment: 'A time-phased volume plan for a plant or product family.',
    parent: 'sg:ProductionObject',
    group: 'production',
    shape: 'round-rectangle',
    keywords: ['MPS', 'schedule', 'plan'],
    order: 61,
  },
  {
    id: 'sg:ProductionOrder',
    label: 'Production Order',
    comment: 'An order to manufacture a quantity of an item at a plant, consuming components from stock.',
    parent: 'sg:ProductionObject',
    group: 'production',
    shape: 'round-rectangle',
    keywords: ['MO', 'manufacturing order', 'work order'],
    requiredProps: ['status', 'quantity'],
    order: 62,
  },
  {
    id: 'sg:QualityInspection',
    label: 'Quality Inspection',
    comment: 'An inspection lot that checks an item against its specification at goods receipt or in process.',
    parent: 'sg:ProductionObject',
    group: 'production',
    shape: 'round-rectangle',
    keywords: ['IQC', 'inspection lot', 'test'],
    requiredProps: ['status'],
    order: 63,
  },
  {
    id: 'sg:NonConformance',
    label: 'Non-Conformance',
    comment: 'A recorded deviation of a material or product from specification, with disposition.',
    parent: 'sg:ProductionObject',
    group: 'risk',
    shape: 'triangle',
    keywords: ['NC', 'defect', 'deviation', 'NCR'],
    requiredProps: ['status'],
    order: 64,
  },

  // ─── logistics & inventory ───────────────────────────────────────────────
  {
    id: 'sg:LogisticsObject',
    label: 'Logistics Object',
    comment: 'A record describing material movement or stock.',
    parent: 'sg:Entity',
    abstract: true,
    group: 'logistics',
    shape: 'barrel',
    order: 70,
  },
  {
    id: 'sg:InventoryPosition',
    label: 'Inventory Position',
    comment: 'The stock on hand for one item at one facility, with safety stock and coverage.',
    parent: 'sg:LogisticsObject',
    group: 'logistics',
    shape: 'barrel',
    keywords: ['stock', 'on hand', 'coverage'],
    requiredProps: ['quantity'],
    order: 71,
  },
  {
    id: 'sg:Shipment',
    label: 'Shipment',
    comment: 'A consignment moving between two locations, carried by a carrier.',
    parent: 'sg:LogisticsObject',
    group: 'logistics',
    shape: 'barrel',
    keywords: ['delivery', 'consignment', 'transport'],
    requiredProps: ['status'],
    order: 72,
  },
  {
    id: 'sg:Lot',
    label: 'Lot',
    comment: 'A traceable batch of an item with a supplier lot number and production origin.',
    parent: 'sg:LogisticsObject',
    group: 'logistics',
    shape: 'barrel',
    keywords: ['batch', 'traceability', 'lot number'],
    order: 73,
  },

  // ─── risk ────────────────────────────────────────────────────────────────
  {
    id: 'sg:RiskEvent',
    label: 'Risk Event',
    comment:
      'A supply, quality or logistics disruption that threatens delivery. Risk events attach to the supplier, material or facility they affect.',
    parent: 'sg:Entity',
    group: 'risk',
    shape: 'triangle',
    keywords: ['disruption', 'issue', 'risk', 'alert'],
    requiredProps: ['severity', 'status'],
    order: 80,
  },

  // ─── knowledge ───────────────────────────────────────────────────────────
  {
    id: 'sg:Document',
    label: 'Document',
    comment: 'A source document in the retrieval corpus: contract, alert, SOP, report or minutes.',
    parent: 'sg:Entity',
    group: 'knowledge',
    shape: 'tag',
    keywords: ['source', 'file', 'record'],
    requiredProps: ['docType', 'date'],
    order: 90,
  },
  {
    id: 'sg:DocumentChunk',
    label: 'Document Chunk',
    comment: 'A retrieval unit: a contiguous passage of a document with an embedding and linked entities.',
    parent: 'sg:Entity',
    group: 'knowledge',
    shape: 'ellipse',
    order: 91,
  },
];

export const CLASS_BY_ID = new Map(CLASSES.map((c) => [c.id, c]));

export const ROOT_CLASS = 'sg:Entity';

/** Depth-first children lookup for class-tree rendering. */
export function childrenOf(parentId: string | undefined): OntologyClass[] {
  return CLASSES.filter((c) => (c.parent ?? undefined) === parentId).sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );
}

/** All descendants (inclusive) of a class. */
export function descendantsOf(classId: string): OntologyClass[] {
  const out: OntologyClass[] = [];
  const walk = (id: string) => {
    const self = CLASS_BY_ID.get(id);
    if (self) out.push(self);
    for (const child of CLASSES.filter((c) => c.parent === id)) walk(child.id);
  };
  walk(classId);
  return out;
}

/** Concrete (instantiable) classes. */
export const CONCRETE_CLASSES = CLASSES.filter((c) => !c.abstract);

/** Every ancestor of a class, root first. */
export function ancestorsOf(classId: string): OntologyClass[] {
  const chain: OntologyClass[] = [];
  let current = CLASS_BY_ID.get(classId);
  while (current) {
    chain.unshift(current);
    current = current.parent ? CLASS_BY_ID.get(current.parent) : undefined;
  }
  return chain;
}
