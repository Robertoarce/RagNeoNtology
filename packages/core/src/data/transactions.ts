import type { GraphEdge, GraphNode } from '@supplygraph/ontology';

/** Transactional records: sourcing, buying, making, moving and the risk register. */

// ─── master supply relationships ────────────────────────────────────────────
export const SUPPLY_EDGES: GraphEdge[] = [
  { from: 'sup-magtech', rel: 'sg:supplies', to: 'mat-ndfeb' },
  { from: 'sup-magtech', rel: 'sg:approvedFor', to: 'mat-ndfeb' },
  { from: 'sup-kyoto', rel: 'sg:supplies', to: 'mat-silsteel' },
  { from: 'sup-kyoto', rel: 'sg:approvedFor', to: 'mat-silsteel' },
  { from: 'sup-alunorte', rel: 'sg:supplies', to: 'mat-al6061' },
  { from: 'sup-alunorte', rel: 'sg:approvedFor', to: 'mat-al6061' },
  { from: 'sup-copperline', rel: 'sg:supplies', to: 'mat-cu08' },
  { from: 'sup-copperline', rel: 'sg:approvedFor', to: 'mat-cu08' },
  { from: 'sup-taiwan', rel: 'sg:supplies', to: 'mat-gan' },
  { from: 'sup-taiwan', rel: 'sg:supplies', to: 'cmp-pcb' },
  { from: 'sup-taiwan', rel: 'sg:approvedFor', to: 'mat-gan' },
  { from: 'sup-yuanpower', rel: 'sg:supplies', to: 'mat-cell' },
  { from: 'sup-yuanpower', rel: 'sg:approvedFor', to: 'mat-cell' },
  { from: 'sup-baltic', rel: 'sg:supplies', to: 'mat-mgaz91' },
  { from: 'sup-baltic', rel: 'sg:supplies', to: 'cmp-gbx' },
  { from: 'sup-baltic', rel: 'sg:approvedFor', to: 'cmp-gbx' },
  { from: 'sup-rhein', rel: 'sg:supplies', to: 'mat-gearset' },
  { from: 'sup-rhein', rel: 'sg:approvedFor', to: 'mat-gearset' },
  { from: 'sup-nordic', rel: 'sg:supplies', to: 'mat-hall' },
  { from: 'sup-nordic', rel: 'sg:approvedFor', to: 'mat-hall' },
  { from: 'sup-iberia', rel: 'sg:supplies', to: 'mat-crate' },
  { from: 'sup-iberia', rel: 'sg:approvedFor', to: 'mat-crate' },

  // approved substitutes
  { from: 'mat-ndfeb', rel: 'sg:substitutableWith', to: 'mat-silsteel' },

  // customers
  { from: 'prd-ax100', rel: 'sg:soldTo', to: 'cus-urbanmove' },
  { from: 'prd-ax100', rel: 'sg:soldTo', to: 'cus-velocita' },
  { from: 'prd-ax200', rel: 'sg:soldTo', to: 'cus-velocita' },
  { from: 'prd-ax200', rel: 'sg:soldTo', to: 'cus-cargoone' },
  { from: 'prd-bx500', rel: 'sg:soldTo', to: 'cus-cargoone' },
  { from: 'prd-stator-kit', rel: 'sg:soldTo', to: 'cus-urbanmove' },

  // people
  { from: 'per-kovacs', rel: 'sg:basedAt', to: 'fac-brno' },
  { from: 'per-ruiz', rel: 'sg:basedAt', to: 'fac-vitoria' },
  { from: 'per-fischer', rel: 'sg:basedAt', to: 'fac-brno' },
];

// ─── purchase orders ────────────────────────────────────────────────────────
type PoSpec = {
  id: string;
  label: string;
  supplier: string;
  item: string;
  qty: number;
  price: number;
  orderDate: string;
  promisedDate: string;
  receivedDate?: string;
  status: string;
  deliverTo: string;
  buyer: string;
  note: string;
};

const PURCHASE_ORDERS: PoSpec[] = [
  {
    id: 'po-1041',
    label: 'PO-2026-1041 · MagTech',
    supplier: 'sup-magtech',
    item: 'mat-ndfeb',
    qty: 1200,
    price: 86.4,
    orderDate: '2026-10-14',
    promisedDate: '2027-01-18',
    status: 'open',
    deliverTo: 'fac-vitoria',
    buyer: 'per-kovacs',
    note: 'Buffer build ahead of the Q4 export-licence review.',
  },
  {
    id: 'po-1042',
    label: 'PO-2026-1042 · Kyoto',
    supplier: 'sup-kyoto',
    item: 'mat-silsteel',
    qty: 3400,
    price: 4.85,
    orderDate: '2026-10-20',
    promisedDate: '2026-12-02',
    status: 'confirmed',
    deliverTo: 'fac-vitoria',
    buyer: 'per-kovacs',
    note: 'Lamination stock for Q1 2027 stator builds.',
  },
  {
    id: 'po-1043',
    label: 'PO-2026-1043 · Rhein',
    supplier: 'sup-rhein',
    item: 'mat-gearset',
    qty: 480,
    price: 312,
    orderDate: '2026-09-02',
    promisedDate: '2026-11-30',
    status: 'delayed',
    deliverTo: 'fac-brno',
    buyer: 'per-kovacs',
    note: 'Gear sets for the AX-200; two weeks behind schedule.',
  },
  {
    id: 'po-1044',
    label: 'PO-2026-1044 · YuanPower',
    supplier: 'sup-yuanpower',
    item: 'mat-cell',
    qty: 19200,
    price: 4.2,
    orderDate: '2026-10-05',
    promisedDate: '2026-12-15',
    status: 'confirmed',
    deliverTo: 'fac-brno',
    buyer: 'per-kovacs',
    note: 'BX-500 cell block; ocean freight via Suez rerouting.',
  },
  {
    id: 'po-1045',
    label: 'PO-2026-1045 · Taiwan Semi',
    supplier: 'sup-taiwan',
    item: 'mat-gan',
    qty: 14400,
    price: 2.35,
    orderDate: '2026-09-28',
    promisedDate: '2026-11-20',
    status: 'delayed',
    deliverTo: 'fac-brno',
    buyer: 'per-kovacs',
    note: 'Held pending the GaN lot-drift containment release.',
  },
  {
    id: 'po-1046',
    label: 'PO-2026-1046 · Baltic',
    supplier: 'sup-baltic',
    item: 'mat-mgaz91',
    qty: 2600,
    price: 3.6,
    orderDate: '2026-10-11',
    promisedDate: '2026-12-08',
    receivedDate: '2026-12-06',
    status: 'received',
    deliverTo: 'fac-brno',
    buyer: 'per-kovacs',
    note: 'Housing blanks; one lot under non-conformance.',
  },
  {
    id: 'po-1047',
    label: 'PO-2026-1047 · CopperLine',
    supplier: 'sup-copperline',
    item: 'mat-cu08',
    qty: 900,
    price: 11.1,
    orderDate: '2026-11-03',
    promisedDate: '2026-11-17',
    receivedDate: '2026-11-16',
    status: 'received',
    deliverTo: 'fac-vitoria',
    buyer: 'per-kovacs',
    note: 'Winding wire for December stator schedule.',
  },
  {
    id: 'po-1048',
    label: 'PO-2026-1048 · AluNorte',
    supplier: 'sup-alunorte',
    item: 'mat-al6061',
    qty: 2200,
    price: 3.15,
    orderDate: '2026-11-09',
    promisedDate: '2026-11-30',
    status: 'confirmed',
    deliverTo: 'fac-vitoria',
    buyer: 'per-kovacs',
    note: 'Rotor carriers and battery frames.',
  },
  {
    id: 'po-1049',
    label: 'PO-2026-1049 · Nordic',
    supplier: 'sup-nordic',
    item: 'mat-hall',
    qty: 5200,
    price: 1.44,
    orderDate: '2026-10-30',
    promisedDate: '2026-11-28',
    receivedDate: '2026-11-27',
    status: 'received',
    deliverTo: 'fac-brno',
    buyer: 'per-kovacs',
    note: 'Position sensors for PCB builds.',
  },
  {
    id: 'po-1050',
    label: 'PO-2026-1050 · Iberia',
    supplier: 'sup-iberia',
    item: 'mat-crate',
    qty: 640,
    price: 24.5,
    orderDate: '2026-11-20',
    promisedDate: '2026-12-04',
    receivedDate: '2026-12-03',
    status: 'received',
    deliverTo: 'fac-dc-rotterdam',
    buyer: 'per-kovacs',
    note: 'Export crates for the December shipment wave.',
  },
];

export const PURCHASE_ORDER_NODES: GraphNode[] = PURCHASE_ORDERS.map((po) => ({
  id: po.id,
  type: 'sg:PurchaseOrder',
  label: po.label,
  description: po.note,
  props: {
    name: po.label,
    status: po.status,
    orderDate: po.orderDate,
    promisedDate: po.promisedDate,
    receivedDate: po.receivedDate ?? null,
    currency: 'EUR',
    quantity: po.qty,
  },
}));

export const PURCHASE_ORDER_LINE_NODES: GraphNode[] = PURCHASE_ORDERS.map((po) => ({
  id: `pol-${po.id.replace('po-', '')}`,
  type: 'sg:PurchaseOrderLine',
  label: `Line ${po.item.replace(/^(mat|cmp|prd)-/, '')} · ${po.qty}`,
  description: `Schedule line for ${po.item} on ${po.label}.`,
  props: {
    name: `Line for ${po.item}`,
    quantity: po.qty,
    lineNumber: 1,
    unitPrice: po.price,
    currency: 'EUR',
    status: po.status,
  },
}));

export const PURCHASE_ORDER_EDGES: GraphEdge[] = PURCHASE_ORDERS.flatMap((po) => [
  { from: po.id, rel: 'sg:placedWith', to: po.supplier },
  { from: po.id, rel: 'sg:hasPoLine', to: `pol-${po.id.replace('po-', '')}` },
  { from: `pol-${po.id.replace('po-', '')}`, rel: 'sg:ordersItem', to: po.item },
  { from: po.id, rel: 'sg:deliversTo', to: po.deliverTo },
  { from: po.id, rel: 'sg:issuedBy', to: po.buyer },
]);

// ─── requisitions, RFQ, quotes, agreements ──────────────────────────────────
export const SOURCING_NODES: GraphNode[] = [
  {
    id: 'req-3301',
    type: 'sg:Requisition',
    label: 'PR-2026-3301 · Gear sets',
    description: 'Requisition for 1,200 gear sets to cover the AX-200 ramp and dual-sourcing buffer.',
    props: { name: 'PR-2026-3301 Gear sets', status: 'approved', date: '2026-11-12', quantity: 1200 },
  },
  {
    id: 'req-3310',
    type: 'sg:Requisition',
    label: 'PR-2026-3310 · Magnet buffer',
    description: 'Requisition for an additional 900 kg of magnets to build a 12-week buffer before the licence review.',
    props: { name: 'PR-2026-3310 Magnet buffer', status: 'approved', date: '2026-11-18', quantity: 900 },
  },
  {
    id: 'rfq-771',
    type: 'sg:Rfq',
    label: 'RFQ-2026-771 · Gear sets',
    description:
      'Dual-sourcing RFQ for the 17:1 helical gear set, issued to reduce the single-source exposure on the AX-200.',
    props: { name: 'RFQ-2026-771 Dual-source helical gear set', status: 'open', date: '2026-11-20' },
  },
  {
    id: 'q-771-ventus',
    type: 'sg:SupplierQuote',
    label: 'Quote · Ventus Gear',
    description: 'Ventus Gear offer at 298 EUR per set with a 49-day lead time and 120-day qualification.',
    props: {
      name: 'Ventus Gear quote for gear sets',
      status: 'received',
      date: '2026-11-28',
      unitPrice: 298,
      currency: 'EUR',
      quantity: 1200,
    },
  },
  {
    id: 'q-771-rhein',
    type: 'sg:SupplierQuote',
    label: 'Quote · Rhein Getriebe',
    description: 'Incumbent offer at 318 EUR per set with 63-day lead time and a capacity ceiling.',
    props: {
      name: 'Rhein Getriebe quote for gear sets',
      status: 'received',
      date: '2026-12-01',
      unitPrice: 318,
      currency: 'EUR',
      quantity: 1200,
    },
  },
  {
    id: 'sa-magtech',
    type: 'sg:SupplyAgreement',
    label: 'SA-2026-MAGTECH',
    description:
      'Frame agreement with Shenzhen MagTech: 96-day lead time, buffer-stock obligation of 12 weeks and a 5% price-adjustment clause on rare-earth indices.',
    props: {
      name: 'Supply agreement Shenzhen MagTech',
      status: 'active',
      effectiveDate: '2024-01-01',
      expiryDate: '2026-12-31',
      leadTimeDays: 96,
      currency: 'EUR',
      spendEur: 4_600_000,
    },
  },
  {
    id: 'sa-rhein',
    type: 'sg:SupplyAgreement',
    label: 'SA-2026-RHEIN',
    description:
      'Frame agreement with Rhein Getriebe: 63-day lead time, single-source designation for the 17:1 gear set and an annual capacity commitment of 28,000 sets.',
    props: {
      name: 'Supply agreement Rhein Getriebe',
      status: 'active',
      effectiveDate: '2023-06-01',
      expiryDate: '2027-05-31',
      leadTimeDays: 63,
      currency: 'EUR',
      spendEur: 2_600_000,
    },
  },
  {
    id: 'sa-yuanpower',
    type: 'sg:SupplyAgreement',
    label: 'SA-2026-YUANPOWER',
    description:
      'Cell supply agreement with YuanPower: 58-day lead time, 4,000-cell MOQ and a take-or-pay volume of 180,000 cells.',
    props: {
      name: 'Supply agreement YuanPower Cells',
      status: 'active',
      effectiveDate: '2025-03-01',
      expiryDate: '2028-02-28',
      leadTimeDays: 58,
      currency: 'EUR',
      spendEur: 6_900_000,
    },
  },
  {
    id: 'sa-taiwan',
    type: 'sg:SupplyAgreement',
    label: 'SA-2026-TAIWAN',
    description:
      'Semiconductor supply agreement with Taiwan Semi Devices: 70-day lead time, 500 ppm quality target and lot-traceability obligations.',
    props: {
      name: 'Supply agreement Taiwan Semi Devices',
      status: 'active',
      effectiveDate: '2025-01-01',
      expiryDate: '2027-12-31',
      leadTimeDays: 70,
      currency: 'EUR',
      spendEur: 5_400_000,
    },
  },
];

export const SOURCING_EDGES: GraphEdge[] = [
  { from: 'req-3301', rel: 'sg:demands', to: 'mat-gearset' },
  { from: 'req-3310', rel: 'sg:demands', to: 'mat-ndfeb' },
  { from: 'rfq-771', rel: 'sg:targetsItem', to: 'mat-gearset' },
  { from: 'q-771-ventus', rel: 'sg:respondsTo', to: 'rfq-771' },
  { from: 'q-771-ventus', rel: 'sg:quotedBy', to: 'sup-ventus' },
  { from: 'q-771-rhein', rel: 'sg:respondsTo', to: 'rfq-771' },
  { from: 'q-771-rhein', rel: 'sg:quotedBy', to: 'sup-rhein' },
  { from: 'sa-magtech', rel: 'sg:governs', to: 'sup-magtech' },
  { from: 'sa-magtech', rel: 'sg:coversItem', to: 'mat-ndfeb' },
  { from: 'sa-rhein', rel: 'sg:governs', to: 'sup-rhein' },
  { from: 'sa-rhein', rel: 'sg:coversItem', to: 'mat-gearset' },
  { from: 'sa-yuanpower', rel: 'sg:governs', to: 'sup-yuanpower' },
  { from: 'sa-yuanpower', rel: 'sg:coversItem', to: 'mat-cell' },
  { from: 'sa-taiwan', rel: 'sg:governs', to: 'sup-taiwan' },
  { from: 'sa-taiwan', rel: 'sg:coversItem', to: 'mat-gan' },
  { from: 'po-1041', rel: 'sg:fulfills', to: 'req-3310' },
  { from: 'po-1043', rel: 'sg:fulfills', to: 'req-3301' },
];

// ─── production ─────────────────────────────────────────────────────────────
export const PRODUCTION_NODES: GraphNode[] = [
  {
    id: 'mo-0412',
    type: 'sg:ProductionOrder',
    label: 'MO-2026-0412 · AX-200',
    description: '240 AX-200 units at Plant Brno, released and partially built.',
    props: {
      name: 'MO-2026-0412 AX-200 build',
      status: 'released',
      quantity: 240,
      date: '2026-12-04',
      effectiveDate: '2026-12-04',
    },
  },
  {
    id: 'mo-0413',
    type: 'sg:ProductionOrder',
    label: 'MO-2026-0413 · AX-100',
    description: '320 AX-100 units in progress at Plant Brno.',
    props: {
      name: 'MO-2026-0413 AX-100 build',
      status: 'in_progress',
      quantity: 320,
      date: '2026-12-07',
      effectiveDate: '2026-12-07',
    },
  },
  {
    id: 'mo-0414',
    type: 'sg:ProductionOrder',
    label: 'MO-2026-0414 · Stator',
    description: '900 stator assemblies at Plant Vitoria.',
    props: {
      name: 'MO-2026-0414 Stator build',
      status: 'released',
      quantity: 900,
      date: '2026-12-05',
      effectiveDate: '2026-12-05',
    },
  },
  {
    id: 'mo-0415',
    type: 'sg:ProductionOrder',
    label: 'MO-2026-0415 · BX-500',
    description: '120 BX-500 cargo drives planned for week 51.',
    props: {
      name: 'MO-2026-0415 BX-500 build',
      status: 'planned',
      quantity: 120,
      date: '2026-12-15',
      effectiveDate: '2026-12-15',
    },
  },
  {
    id: 'mo-0416',
    type: 'sg:ProductionOrder',
    label: 'MO-2026-0416 · PCB',
    description: '500 controller PCBs on the SMT line.',
    props: {
      name: 'MO-2026-0416 PCB build',
      status: 'released',
      quantity: 500,
      date: '2026-12-06',
      effectiveDate: '2026-12-06',
    },
  },
  {
    id: 'plan-2027q1',
    type: 'sg:ProductionPlan',
    label: 'Plan Q1 2027',
    description: 'Draft build plan for Q1 2027 across the AX and BX families.',
    props: { name: 'Q1 2027 Build Plan', status: 'draft', effectiveDate: '2027-01-01', date: '2026-11-25' },
  },
];

export const PRODUCTION_EDGES: GraphEdge[] = [
  { from: 'mo-0412', rel: 'sg:producesItem', to: 'prd-ax200' },
  { from: 'mo-0412', rel: 'sg:consumesItem', to: 'cmp-stator' },
  { from: 'mo-0412', rel: 'sg:consumesItem', to: 'cmp-gbx' },
  { from: 'mo-0412', rel: 'sg:executedAt', to: 'fac-brno' },
  { from: 'mo-0412', rel: 'sg:usesWorkCenter', to: 'wc-assy' },
  { from: 'mo-0412', rel: 'sg:plannedBy', to: 'per-ruiz' },
  { from: 'mo-0413', rel: 'sg:producesItem', to: 'prd-ax100' },
  { from: 'mo-0413', rel: 'sg:consumesItem', to: 'cmp-stator' },
  { from: 'mo-0413', rel: 'sg:executedAt', to: 'fac-brno' },
  { from: 'mo-0413', rel: 'sg:usesWorkCenter', to: 'wc-assy' },
  { from: 'mo-0413', rel: 'sg:plannedBy', to: 'per-ruiz' },
  { from: 'mo-0414', rel: 'sg:producesItem', to: 'cmp-stator' },
  { from: 'mo-0414', rel: 'sg:consumesItem', to: 'mat-ndfeb' },
  { from: 'mo-0414', rel: 'sg:executedAt', to: 'fac-vitoria' },
  { from: 'mo-0414', rel: 'sg:usesWorkCenter', to: 'wc-wind' },
  { from: 'mo-0414', rel: 'sg:plannedBy', to: 'per-ruiz' },
  { from: 'mo-0415', rel: 'sg:producesItem', to: 'prd-bx500' },
  { from: 'mo-0415', rel: 'sg:consumesItem', to: 'cmp-bat' },
  { from: 'mo-0415', rel: 'sg:executedAt', to: 'fac-brno' },
  { from: 'mo-0415', rel: 'sg:usesWorkCenter', to: 'wc-assy' },
  { from: 'mo-0416', rel: 'sg:producesItem', to: 'cmp-pcb' },
  { from: 'mo-0416', rel: 'sg:consumesItem', to: 'mat-gan' },
  { from: 'mo-0416', rel: 'sg:executedAt', to: 'fac-brno' },
  { from: 'mo-0416', rel: 'sg:usesWorkCenter', to: 'wc-smt' },
  { from: 'plan-2027q1', rel: 'sg:plansFor', to: 'prd-ax100' },
  { from: 'plan-2027q1', rel: 'sg:plansFor', to: 'prd-ax200' },
  { from: 'plan-2027q1', rel: 'sg:plansFor', to: 'prd-bx500' },
];

// ─── quality ────────────────────────────────────────────────────────────────
export const QUALITY_NODES: GraphNode[] = [
  {
    id: 'qi-501',
    type: 'sg:QualityInspection',
    label: 'QI-2026-501 · Magnets',
    description: 'Incoming inspection of the MagTech magnet lot; coating thickness below specification.',
    props: { name: 'QI-2026-501 Magnet coating inspection', status: 'failed', date: '2026-09-18' },
  },
  {
    id: 'qi-502',
    type: 'sg:QualityInspection',
    label: 'QI-2026-502 · GaN lot',
    description: 'Incoming inspection of the GaN MOSFET lot; threshold voltage drift detected.',
    props: { name: 'QI-2026-502 GaN MOSFET inspection', status: 'failed', date: '2026-11-21' },
  },
  {
    id: 'qi-503',
    type: 'sg:QualityInspection',
    label: 'QI-2026-503 · Gear sets',
    description: 'Incoming inspection of Rhein gear sets; all characteristics within tolerance.',
    props: { name: 'QI-2026-503 Gear set inspection', status: 'passed', date: '2026-11-08' },
  },
  {
    id: 'nc-77',
    type: 'sg:NonConformance',
    label: 'NC-2026-77 · Housing porosity',
    description:
      'Porosity found on 6.2% of the AX-200 gearbox housings from Baltic Casting lot B-2201. Disposition: sorting and rework.',
    props: {
      name: 'NC-2026-77 Gearbox housing porosity',
      status: 'open',
      severity: 'high',
      date: '2026-12-02',
      quantity: 38,
    },
  },
  {
    id: 'nc-78',
    type: 'sg:NonConformance',
    label: 'NC-2026-78 · Magnet coating',
    description: 'Coating thickness of 8 µm against a 12 µm minimum on the MagTech lot. Disposition: accepted with deviation.',
    props: {
      name: 'NC-2026-78 Magnet coating thickness',
      status: 'closed',
      severity: 'medium',
      date: '2026-09-18',
      quantity: 120,
    },
  },
];

export const QUALITY_EDGES: GraphEdge[] = [
  { from: 'qi-501', rel: 'sg:inspectsItem', to: 'mat-ndfeb' },
  { from: 'qi-501', rel: 'sg:inspectsLot', to: 'lot-mag-0921' },
  { from: 'qi-502', rel: 'sg:inspectsItem', to: 'mat-gan' },
  { from: 'qi-502', rel: 'sg:inspectsLot', to: 'lot-gan-4417' },
  { from: 'qi-503', rel: 'sg:inspectsItem', to: 'mat-gearset' },
  { from: 'qi-503', rel: 'sg:inspectsLot', to: 'lot-gear-1180' },
  { from: 'nc-77', rel: 'sg:raisedAgainst', to: 'cmp-gbx' },
  { from: 'nc-77', rel: 'sg:tracedToLot', to: 'lot-balc-2201' },
  { from: 'nc-78', rel: 'sg:raisedAgainst', to: 'mat-ndfeb' },
  { from: 'nc-78', rel: 'sg:tracedToLot', to: 'lot-mag-0921' },
];

// ─── logistics ──────────────────────────────────────────────────────────────
export const LOGISTICS_NODES: GraphNode[] = [
  {
    id: 'lot-mag-0921',
    type: 'sg:Lot',
    label: 'LOT MAG-0921',
    description: 'MagTech magnet lot with a confirmed coating deviation.',
    props: { name: 'MagTech lot MAG-0921', status: 'released', date: '2026-09-12', quantity: 1200 },
  },
  {
    id: 'lot-gan-4417',
    type: 'sg:Lot',
    label: 'LOT GAN-4417',
    description: 'GaN MOSFET lot under containment after threshold voltage drift.',
    props: { name: 'Taiwan Semi lot GAN-4417', status: 'quarantined', date: '2026-11-14', quantity: 4800 },
  },
  {
    id: 'lot-gear-1180',
    type: 'sg:Lot',
    label: 'LOT GEAR-1180',
    description: 'Rhein gear set lot, fully released.',
    props: { name: 'Rhein lot GEAR-1180', status: 'released', date: '2026-11-05', quantity: 480 },
  },
  {
    id: 'lot-balc-2201',
    type: 'sg:Lot',
    label: 'LOT BALC-2201',
    description: 'Baltic Casting magnesium lot with porosity findings.',
    props: { name: 'Baltic lot BALC-2201', status: 'on_hold', date: '2026-11-28', quantity: 2600 },
  },
  {
    id: 'lot-sta-3310',
    type: 'sg:Lot',
    label: 'LOT STA-3310',
    description: 'Stator lot produced at Plant Vitoria, shipped to Velocita.',
    props: { name: 'Vitoria stator lot STA-3310', status: 'shipped', date: '2026-11-30', quantity: 640 },
  },
  {
    id: 'shp-9001',
    type: 'sg:Shipment',
    label: 'SHIP-2026-9001 · Velocita',
    description: 'Ocean freight to Trieste with a 12-day transit extension from Red Sea rerouting.',
    props: { name: 'Shipment to Velocita', status: 'delayed', date: '2026-11-29', quantity: 240 },
  },
  {
    id: 'shp-9002',
    type: 'sg:Shipment',
    label: 'SHIP-2026-9002 · UrbanMove',
    description: 'Road freight from DC Rotterdam to Paris.',
    props: { name: 'Shipment to UrbanMove', status: 'in_transit', date: '2026-12-06', quantity: 380 },
  },
  {
    id: 'shp-9003',
    type: 'sg:Shipment',
    label: 'SHIP-2026-9003 · CargoOne',
    description: 'Delivered BX-500 consignment to Amsterdam.',
    props: { name: 'Shipment to CargoOne', status: 'delivered', date: '2026-11-24', quantity: 60 },
  },
  {
    id: 'inv-vitoria-ndfeb',
    type: 'sg:InventoryPosition',
    label: 'Stock · NdFeB @ Vitoria',
    description: 'Magnet stock covering 9.5 days of stator demand.',
    props: { name: 'NdFeB magnets at Plant Vitoria', quantity: 420, coverageDays: 9.5, safetyStock: 600, unit: 'kg' },
  },
  {
    id: 'inv-brno-gearset',
    type: 'sg:InventoryPosition',
    label: 'Stock · Gear sets @ Brno',
    description: 'Gear set stock at 6.1 days of coverage against a 500-set safety stock.',
    props: { name: 'Gear sets at Plant Brno', quantity: 310, coverageDays: 6.1, safetyStock: 500, unit: 'set' },
  },
  {
    id: 'inv-brno-cell',
    type: 'sg:InventoryPosition',
    label: 'Stock · Cells @ Brno',
    description: '21700 cell stock covering 7.4 days of BX-500 demand.',
    props: { name: 'Li-ion cells at Plant Brno', quantity: 8400, coverageDays: 7.4, safetyStock: 12000, unit: 'pcs' },
  },
  {
    id: 'inv-brno-gan',
    type: 'sg:InventoryPosition',
    label: 'Stock · GaN @ Brno',
    description: 'GaN MOSFET stock covering 5.2 days, partially quarantined.',
    props: { name: 'GaN MOSFETs at Plant Brno', quantity: 2100, coverageDays: 5.2, safetyStock: 4000, unit: 'pcs' },
  },
  {
    id: 'inv-rotterdam-ax100',
    type: 'sg:InventoryPosition',
    label: 'Stock · AX-100 @ Rotterdam',
    description: 'Finished-goods buffer covering 12 days of customer demand.',
    props: { name: 'AX-100 at DC Rotterdam', quantity: 180, coverageDays: 12, safetyStock: 120, unit: 'pcs' },
  },
];

export const LOGISTICS_EDGES: GraphEdge[] = [
  { from: 'lot-mag-0921', rel: 'sg:lotOf', to: 'mat-ndfeb' },
  { from: 'lot-gan-4417', rel: 'sg:lotOf', to: 'mat-gan' },
  { from: 'lot-gear-1180', rel: 'sg:lotOf', to: 'mat-gearset' },
  { from: 'lot-balc-2201', rel: 'sg:lotOf', to: 'mat-mgaz91' },
  { from: 'lot-sta-3310', rel: 'sg:lotOf', to: 'cmp-stator' },
  { from: 'lot-sta-3310', rel: 'sg:producedLotAt', to: 'fac-vitoria' },
  { from: 'shp-9001', rel: 'sg:carriedBy', to: 'car-mare' },
  { from: 'shp-9001', rel: 'sg:containsLot', to: 'lot-sta-3310' },
  { from: 'shp-9001', rel: 'sg:boundFor', to: 'cus-velocita' },
  { from: 'shp-9001', rel: 'sg:loadedAt', to: 'fac-dc-rotterdam' },
  { from: 'shp-9002', rel: 'sg:carriedBy', to: 'car-rhenus' },
  { from: 'shp-9002', rel: 'sg:boundFor', to: 'cus-urbanmove' },
  { from: 'shp-9002', rel: 'sg:loadedAt', to: 'fac-dc-rotterdam' },
  { from: 'shp-9003', rel: 'sg:carriedBy', to: 'car-nordic' },
  { from: 'shp-9003', rel: 'sg:boundFor', to: 'cus-cargoone' },
  { from: 'shp-9003', rel: 'sg:loadedAt', to: 'fac-brno' },
  { from: 'inv-vitoria-ndfeb', rel: 'sg:storedAt', to: 'fac-vitoria' },
  { from: 'inv-vitoria-ndfeb', rel: 'sg:inventoryOf', to: 'mat-ndfeb' },
  { from: 'inv-brno-gearset', rel: 'sg:storedAt', to: 'fac-brno' },
  { from: 'inv-brno-gearset', rel: 'sg:inventoryOf', to: 'mat-gearset' },
  { from: 'inv-brno-cell', rel: 'sg:storedAt', to: 'fac-brno' },
  { from: 'inv-brno-cell', rel: 'sg:inventoryOf', to: 'mat-cell' },
  { from: 'inv-brno-gan', rel: 'sg:storedAt', to: 'fac-brno' },
  { from: 'inv-brno-gan', rel: 'sg:inventoryOf', to: 'mat-gan' },
  { from: 'inv-rotterdam-ax100', rel: 'sg:storedAt', to: 'fac-dc-rotterdam' },
  { from: 'inv-rotterdam-ax100', rel: 'sg:inventoryOf', to: 'prd-ax100' },
];

// ─── risk register ──────────────────────────────────────────────────────────
export const RISK_NODES: GraphNode[] = [
  {
    id: 'rsk-ree',
    type: 'sg:RiskEvent',
    label: 'Rare-earth licence review',
    description:
      'Chinese export-licence review for heavy rare earths. A licence refusal would freeze magnet shipments from Shenzhen MagTech for up to 16 weeks.',
    props: {
      name: 'Rare-earth export licence review',
      severity: 'critical',
      status: 'open',
      riskScore: 78,
      date: '2026-11-10',
    },
  },
  {
    id: 'rsk-gan',
    type: 'sg:RiskEvent',
    label: 'GaN MOSFET lot drift',
    description:
      'Threshold-voltage drift of 11% on GaN MOSFET lot GAN-4417. Containment keeps 4,800 devices quarantined pending supplier 8D.',
    props: {
      name: 'GaN MOSFET lot drift',
      severity: 'high',
      status: 'open',
      riskScore: 61,
      date: '2026-11-21',
    },
  },
  {
    id: 'rsk-gear',
    type: 'sg:RiskEvent',
    label: 'Gear set capacity ceiling',
    description:
      'Rhein Getriebe cannot exceed 2,300 gear sets per month until Q2 2027, capping AX-200 output at 2,300 units per month.',
    props: {
      name: 'Gear set capacity ceiling at Rhein Getriebe',
      severity: 'high',
      status: 'open',
      riskScore: 52,
      date: '2026-09-30',
    },
  },
  {
    id: 'rsk-freight',
    type: 'sg:RiskEvent',
    label: 'Red Sea transit extension',
    description:
      'Cape of Good Hope routing adds 12 days to Asia-Europe ocean transit, threatening the BX-500 cell replenishment cycle.',
    props: {
      name: 'Red Sea routing transit extension',
      severity: 'medium',
      status: 'open',
      riskScore: 44,
      date: '2026-11-05',
    },
  },
  {
    id: 'rsk-magnet-quality',
    type: 'sg:RiskEvent',
    label: 'Magnet coating deviation',
    description: 'Coating thickness below the 12 µm minimum on lot MAG-0921. Closed with an accepted deviation.',
    props: {
      name: 'Magnet coating thickness deviation',
      severity: 'medium',
      status: 'closed',
      riskScore: 28,
      date: '2026-09-18',
    },
  },
];

export const RISK_EDGES: GraphEdge[] = [
  { from: 'rsk-ree', rel: 'sg:affectsSupplier', to: 'sup-magtech' },
  { from: 'rsk-ree', rel: 'sg:affectsItem', to: 'mat-ndfeb' },
  { from: 'rsk-ree', rel: 'sg:affectsFacility', to: 'fac-vitoria' },
  { from: 'rsk-ree', rel: 'sg:mitigatedBy', to: 'req-3310' },
  { from: 'rsk-gan', rel: 'sg:affectsSupplier', to: 'sup-taiwan' },
  { from: 'rsk-gan', rel: 'sg:affectsItem', to: 'mat-gan' },
  { from: 'rsk-gan', rel: 'sg:affectsFacility', to: 'fac-brno' },
  { from: 'rsk-gear', rel: 'sg:affectsSupplier', to: 'sup-rhein' },
  { from: 'rsk-gear', rel: 'sg:affectsItem', to: 'mat-gearset' },
  { from: 'rsk-gear', rel: 'sg:affectsFacility', to: 'fac-brno' },
  { from: 'rsk-gear', rel: 'sg:mitigatedBy', to: 'rfq-771' },
  { from: 'rsk-gear', rel: 'sg:mitigatedBy', to: 'req-3301' },
  { from: 'rsk-freight', rel: 'sg:affectsSupplier', to: 'sup-yuanpower' },
  { from: 'rsk-freight', rel: 'sg:affectsItem', to: 'mat-cell' },
  { from: 'rsk-freight', rel: 'sg:affectsFacility', to: 'fac-dc-rotterdam' },
  { from: 'rsk-magnet-quality', rel: 'sg:affectsSupplier', to: 'sup-magtech' },
  { from: 'rsk-magnet-quality', rel: 'sg:affectsItem', to: 'mat-ndfeb' },
];

export const TRANSACTION_NODES: GraphNode[] = [
  ...PURCHASE_ORDER_NODES,
  ...PURCHASE_ORDER_LINE_NODES,
  ...SOURCING_NODES,
  ...PRODUCTION_NODES,
  ...QUALITY_NODES,
  ...LOGISTICS_NODES,
  ...RISK_NODES,
];

export const TRANSACTION_EDGES: GraphEdge[] = [
  ...SUPPLY_EDGES,
  ...PURCHASE_ORDER_EDGES,
  ...SOURCING_EDGES,
  ...PRODUCTION_EDGES,
  ...QUALITY_EDGES,
  ...LOGISTICS_EDGES,
  ...RISK_EDGES,
];
