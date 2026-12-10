import { CLASS_BY_ID, OBJECT_PROPERTY_BY_ID, ancestorsOf } from '@supplygraph/ontology';

/** `sg:hasPoLine` -> `HAS_PO_LINE` */
export function relToType(rel: string): string {
  const local = rel.includes(':') ? rel.slice(rel.indexOf(':') + 1) : rel;
  return local
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .toUpperCase();
}

/** `HAS_PO_LINE` -> `sg:hasPoLine`, using the ontology as the authority. */
export const TYPE_TO_REL: Record<string, string> = Object.fromEntries(
  [...new Set([...OBJECT_PROPERTY_BY_ID.values()].map((property) => property.id))].map((rel) => [
    relToType(rel),
    rel,
  ]),
);

export function typeToRel(type: string): string | undefined {
  return TYPE_TO_REL[type];
}

const LABEL_OVERRIDES: Record<string, string> = {
  'sg:BillOfMaterials': 'BOM',
  'sg:BOMLine': 'BOMLine',
  'sg:Rfq': 'RFQ',
  'sg:SupplyAgreement': 'Agreement',
  'sg:PurchaseOrder': 'PurchaseOrder',
  'sg:PurchaseOrderLine': 'POLine',
  'sg:ProductionOrder': 'ProductionOrder',
  'sg:ProductionPlan': 'ProductionPlan',
  'sg:QualityInspection': 'Inspection',
  'sg:NonConformance': 'NonConformance',
  'sg:InventoryPosition': 'Inventory',
  'sg:RiskEvent': 'RiskEvent',
  'sg:DocumentChunk': 'Chunk',
};

/** `sg:PurchaseOrder` -> `PurchaseOrder` (Neo4j label safe). */
export function classToLabel(classId: string): string {
  if (LABEL_OVERRIDES[classId]) return LABEL_OVERRIDES[classId]!;
  const local = classId.includes(':') ? classId.slice(classId.indexOf(':') + 1) : classId;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/**
 * All labels attached to an instance node: its class, every ancestor and the
 * universal `Entity` label. This is what makes `MATCH (n:Item)` and
 * `MATCH (n:Entity)` both work in Neo4j.
 */
export function labelsForClass(classId: string): string[] {
  const chain = ancestorsOf(classId).map((c) => classToLabel(c.id));
  return [...new Set(['Entity', ...chain])];
}

export function classLabelOf(classId: string): string {
  return CLASS_BY_ID.get(classId)?.label ?? classId.replace(/^sg:/, '');
}

export function isSubclassOf(classId: string, ancestor: string): boolean {
  if (classId === ancestor) return true;
  return ancestorsOf(classId).some((c) => c.id === ancestor);
}
