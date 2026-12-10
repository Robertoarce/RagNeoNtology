import type { GraphEdge, GraphNode } from '@supplygraph/ontology';

/**
 * Engineering master data: bills of materials, structure lines, routings,
 * operations and one engineering change notice.
 *
 * The BOM is deliberately two levels deep (product -> component -> material) so
 * that multi-hop retrieval has something real to traverse.
 */

export const BOM_NODES: GraphNode[] = [
  {
    id: 'bom-ax100',
    type: 'sg:BillOfMaterials',
    label: 'BOM AX-100 v3',
    description: 'Single-level BOM for the AX-100 final assembly at Plant Brno.',
    props: { name: 'BOM AX-100 v3', version: 'v3', status: 'released', effectiveDate: '2026-04-01' },
  },
  {
    id: 'bom-ax200',
    type: 'sg:BillOfMaterials',
    label: 'BOM AX-200 v2',
    description: 'BOM for the AX-200, revised by ECN-117 to a die-cast gearbox housing.',
    props: { name: 'BOM AX-200 v2', version: 'v2', status: 'released', effectiveDate: '2026-06-15' },
  },
  {
    id: 'bom-bx500',
    type: 'sg:BillOfMaterials',
    label: 'BOM BX-500 v1',
    description: 'BOM for the BX-500 cargo drive, including the 48 V battery pack.',
    props: { name: 'BOM BX-500 v1', version: 'v1', status: 'released', effectiveDate: '2026-02-01' },
  },
  {
    id: 'bom-stator',
    type: 'sg:BillOfMaterials',
    label: 'BOM Stator 100 v2',
    description: 'In-house stator structure: magnets, laminations and copper winding.',
    props: { name: 'BOM Stator 100 v2', version: 'v2', status: 'released', effectiveDate: '2026-01-20' },
  },
  {
    id: 'bom-rotor',
    type: 'sg:BillOfMaterials',
    label: 'BOM Rotor 100 v2',
    description: 'In-house rotor structure: magnets, laminations and aluminium carrier.',
    props: { name: 'BOM Rotor 100 v2', version: 'v2', status: 'released', effectiveDate: '2026-01-20' },
  },
  {
    id: 'bom-gbx',
    type: 'sg:BillOfMaterials',
    label: 'BOM Gearbox Housing 200 v1',
    description: 'Housing plus gear set for the AX-200 gearbox.',
    props: { name: 'BOM Gearbox Housing 200 v1', version: 'v1', status: 'released', effectiveDate: '2026-06-15' },
  },
  {
    id: 'bom-pcb',
    type: 'sg:BillOfMaterials',
    label: 'BOM Controller PCB 300 v4',
    description: 'Electronics BOM for the controller board.',
    props: { name: 'BOM Controller PCB 300 v4', version: 'v4', status: 'released', effectiveDate: '2026-03-10' },
  },
  {
    id: 'bom-bat',
    type: 'sg:BillOfMaterials',
    label: 'BOM Battery Pack 48V v1',
    description: 'Cell block and frame structure for the 48 V pack.',
    props: { name: 'BOM Battery Pack 48V v1', version: 'v1', status: 'released', effectiveDate: '2026-02-01' },
  },
];

type BomLineSpec = {
  bom: string;
  item: string;
  qty: number;
  scrap?: number;
  note: string;
};

const BOM_LINES: BomLineSpec[] = [
  { bom: 'bom-ax100', item: 'cmp-stator', qty: 1, note: 'Wound stator, Plant Vitoria' },
  { bom: 'bom-ax100', item: 'cmp-rotor', qty: 1, note: 'Rotor assembly, Plant Vitoria' },
  { bom: 'bom-ax100', item: 'cmp-pcb', qty: 1, scrap: 1.5, note: 'Controller board, SMT at Brno' },
  { bom: 'bom-ax100', item: 'mat-crate', qty: 1, note: 'Export packaging' },

  { bom: 'bom-ax200', item: 'cmp-stator', qty: 1, note: 'Shared with AX-100' },
  { bom: 'bom-ax200', item: 'cmp-rotor', qty: 1, note: 'Shared with AX-100' },
  { bom: 'bom-ax200', item: 'cmp-gbx', qty: 1, scrap: 2, note: 'Gearbox housing with gear set' },
  { bom: 'bom-ax200', item: 'cmp-pcb', qty: 1, note: 'Same controller as AX-100' },
  { bom: 'bom-ax200', item: 'mat-crate', qty: 1, note: 'Export packaging' },

  { bom: 'bom-bx500', item: 'cmp-stator', qty: 2, note: 'Dual motor: two stators' },
  { bom: 'bom-bx500', item: 'cmp-rotor', qty: 2, note: 'Dual motor: two rotors' },
  { bom: 'bom-bx500', item: 'cmp-bat', qty: 1, note: 'Integrated 48 V pack' },
  { bom: 'bom-bx500', item: 'cmp-pcb', qty: 1, note: 'Controller board' },
  { bom: 'bom-bx500', item: 'mat-crate', qty: 2, note: 'Heavy-duty packaging' },

  { bom: 'bom-stator', item: 'mat-ndfeb', qty: 0.42, note: 'Cured magnet segments' },
  { bom: 'bom-stator', item: 'mat-silsteel', qty: 1.8, scrap: 8, note: 'Lamination stack' },
  { bom: 'bom-stator', item: 'mat-cu08', qty: 0.6, scrap: 3, note: 'Winding wire' },

  { bom: 'bom-rotor', item: 'mat-ndfeb', qty: 0.28, note: 'Rotor magnets' },
  { bom: 'bom-rotor', item: 'mat-silsteel', qty: 1.1, scrap: 8, note: 'Rotor lamination stack' },
  { bom: 'bom-rotor', item: 'mat-al6061', qty: 0.9, scrap: 5, note: 'Machined carrier' },

  { bom: 'bom-gbx', item: 'mat-mgaz91', qty: 2.4, scrap: 6, note: 'Die-cast housing blank' },
  { bom: 'bom-gbx', item: 'mat-gearset', qty: 1, note: '17:1 helical gear pair' },

  { bom: 'bom-pcb', item: 'mat-gan', qty: 6, scrap: 2, note: 'Six power switches per board' },
  { bom: 'bom-pcb', item: 'mat-hall', qty: 2, note: 'Position sensing' },

  { bom: 'bom-bat', item: 'mat-cell', qty: 40, scrap: 1, note: '10s4p cell configuration' },
  { bom: 'bom-bat', item: 'mat-al6061', qty: 0.4, note: 'Pack frame' },
];

export const BOM_LINE_NODES: GraphNode[] = BOM_LINES.map((line, index) => {
  const lineNo = index + 1;
  return {
    id: `boml-${line.bom.replace('bom-', '')}-${lineNo}`,
    type: 'sg:BOMLine',
    label: `${line.bom.replace('bom-', 'BOM ')} · line ${lineNo}`,
    description: line.note,
    props: {
      name: line.note,
      quantity: line.qty,
      lineNumber: lineNo,
      scrapPct: line.scrap ?? 0,
      unit: 'pcs',
      status: 'released',
    },
  };
});

export const BOM_EDGES: GraphEdge[] = [
  { from: 'prd-ax100', rel: 'sg:hasBom', to: 'bom-ax100' },
  { from: 'prd-ax200', rel: 'sg:hasBom', to: 'bom-ax200' },
  { from: 'prd-bx500', rel: 'sg:hasBom', to: 'bom-bx500' },
  { from: 'cmp-stator', rel: 'sg:hasBom', to: 'bom-stator' },
  { from: 'cmp-rotor', rel: 'sg:hasBom', to: 'bom-rotor' },
  { from: 'cmp-gbx', rel: 'sg:hasBom', to: 'bom-gbx' },
  { from: 'cmp-pcb', rel: 'sg:hasBom', to: 'bom-pcb' },
  { from: 'cmp-bat', rel: 'sg:hasBom', to: 'bom-bat' },
  { from: 'prd-stator-kit', rel: 'sg:hasBom', to: 'bom-stator' },
  ...BOM_LINES.flatMap((line, index) => {
    const lineId = `boml-${line.bom.replace('bom-', '')}-${index + 1}`;
    return [
      { from: line.bom, rel: 'sg:hasBomLine', to: lineId } as GraphEdge,
      { from: lineId, rel: 'sg:requiresItem', to: line.item } as GraphEdge,
    ];
  }),
];

/** Routings and their operations. */
export const ROUTING_NODES: GraphNode[] = [
  {
    id: 'rt-ax100',
    type: 'sg:Routing',
    label: 'Routing AX-100',
    description: 'Winding at Vitoria, final assembly and test at Brno.',
    props: { name: 'Routing AX-100', version: 'v3', status: 'released' },
  },
  {
    id: 'rt-bx500',
    type: 'sg:Routing',
    label: 'Routing BX-500',
    description: 'Assembly and test at Brno; stators sourced from Vitoria.',
    props: { name: 'Routing BX-500', version: 'v1', status: 'released' },
  },
  {
    id: 'rt-stator',
    type: 'sg:Routing',
    label: 'Routing Stator 100',
    description: 'Winding and impregnation at Plant Vitoria.',
    props: { name: 'Routing Stator 100', version: 'v2', status: 'released' },
  },
];

export const OPERATION_NODES: GraphNode[] = [
  {
    id: 'op-wind',
    type: 'sg:Operation',
    label: 'Winding OP-10',
    description: 'Needle winding of stator and rotor coils, including trickle impregnation.',
    props: { name: 'Winding OP-10', sequence: 10, standardMinutes: 4.5, status: 'released' },
  },
  {
    id: 'op-assy',
    type: 'sg:Operation',
    label: 'Final Assembly OP-20',
    description: 'Press-fit, gearbox mounting, PCB integration and housing closure.',
    props: { name: 'Final Assembly OP-20', sequence: 20, standardMinutes: 11.2, status: 'released' },
  },
  {
    id: 'op-test',
    type: 'sg:Operation',
    label: 'End-of-Line Test OP-30',
    description: 'Functional, endurance and high-potential test of the finished unit.',
    props: { name: 'End-of-Line Test OP-30', sequence: 30, standardMinutes: 6.8, status: 'released' },
  },
];

export const ROUTING_EDGES: GraphEdge[] = [
  { from: 'rt-ax100', rel: 'sg:routingFor', to: 'prd-ax100' },
  { from: 'rt-bx500', rel: 'sg:routingFor', to: 'prd-bx500' },
  { from: 'rt-stator', rel: 'sg:routingFor', to: 'cmp-stator' },
  { from: 'rt-ax100', rel: 'sg:hasOperation', to: 'op-assy' },
  { from: 'rt-ax100', rel: 'sg:hasOperation', to: 'op-test' },
  { from: 'rt-bx500', rel: 'sg:hasOperation', to: 'op-assy' },
  { from: 'rt-bx500', rel: 'sg:hasOperation', to: 'op-test' },
  { from: 'rt-stator', rel: 'sg:hasOperation', to: 'op-wind' },
  { from: 'op-wind', rel: 'sg:performedAt', to: 'wc-wind' },
  { from: 'op-assy', rel: 'sg:performedAt', to: 'wc-assy' },
  { from: 'op-test', rel: 'sg:performedAt', to: 'wc-test' },
];

export const ENGINEERING_CHANGE_NODES: GraphNode[] = [
  {
    id: 'ecn-117',
    type: 'sg:EngineeringChange',
    label: 'ECN-117 Gearbox housing',
    description:
      'Replaced the machined aluminium housing with a die-cast magnesium housing, moving the part to Baltic Casting.',
    props: {
      name: 'ECN-117 Gearbox housing to die-cast magnesium',
      version: '1',
      status: 'implemented',
      effectiveDate: '2026-06-15',
      description:
        'Cost reduction of 18 EUR per unit; introduced a single-source dependency on Baltic Casting for AZ91D.',
    },
  },
];

export const ENGINEERING_CHANGE_EDGES: GraphEdge[] = [
  { from: 'ecn-117', rel: 'sg:changesBom', to: 'bom-ax200' },
];

export const ENGINEERING_NODES: GraphNode[] = [
  ...BOM_NODES,
  ...BOM_LINE_NODES,
  ...ROUTING_NODES,
  ...OPERATION_NODES,
  ...ENGINEERING_CHANGE_NODES,
];

export const ENGINEERING_EDGES: GraphEdge[] = [
  ...BOM_EDGES,
  ...ROUTING_EDGES,
  ...ENGINEERING_CHANGE_EDGES,
];
