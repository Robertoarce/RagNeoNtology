import { OBJECT_PROPERTIES } from '@supplygraph/ontology';

/** Human labels for relationship types, shared by the API and the web client. */
export const REL_LABELS: Record<string, string> = Object.fromEntries(
  OBJECT_PROPERTIES.map((property) => [property.id, property.label]),
);

/** Visual weight for edge rendering: heavy edges are the ones retrieval follows. */
export const REL_WEIGHTS: Record<string, number> = Object.fromEntries(
  OBJECT_PROPERTIES.map((property) => [property.id, property.traversal]),
);

export const REL_GROUPS: Record<string, string> = {
  'sg:supplies': 'supply',
  'sg:suppliedBy': 'supply',
  'sg:approvedFor': 'supply',
  'sg:soldTo': 'supply',
  'sg:substitutableWith': 'supply',
  'sg:hasBom': 'engineering',
  'sg:bomOf': 'engineering',
  'sg:hasBomLine': 'engineering',
  'sg:requiresItem': 'engineering',
  'sg:incorporates': 'engineering',
  'sg:routingFor': 'engineering',
  'sg:hasOperation': 'engineering',
  'sg:performedAt': 'engineering',
  'sg:changesBom': 'engineering',
  'sg:governs': 'procurement',
  'sg:coversItem': 'procurement',
  'sg:placedWith': 'procurement',
  'sg:hasPoLine': 'procurement',
  'sg:lineOf': 'procurement',
  'sg:ordersItem': 'procurement',
  'sg:deliversTo': 'procurement',
  'sg:issuedBy': 'procurement',
  'sg:fulfills': 'procurement',
  'sg:demands': 'procurement',
  'sg:respondsTo': 'procurement',
  'sg:quotedBy': 'procurement',
  'sg:targetsItem': 'procurement',
  'sg:producesItem': 'production',
  'sg:consumesItem': 'production',
  'sg:executedAt': 'production',
  'sg:usesWorkCenter': 'production',
  'sg:plannedBy': 'production',
  'sg:plansFor': 'production',
  'sg:inspectsItem': 'quality',
  'sg:inspectsLot': 'quality',
  'sg:raisedAgainst': 'quality',
  'sg:tracedToLot': 'quality',
  'sg:affectsSupplier': 'risk',
  'sg:affectsItem': 'risk',
  'sg:affectsFacility': 'risk',
  'sg:mitigatedBy': 'risk',
  'sg:storedAt': 'logistics',
  'sg:inventoryOf': 'logistics',
  'sg:carriedBy': 'logistics',
  'sg:containsLot': 'logistics',
  'sg:lotOf': 'logistics',
  'sg:producedLotAt': 'logistics',
  'sg:boundFor': 'logistics',
  'sg:loadedAt': 'logistics',
  'sg:basedAt': 'org',
  'sg:documents': 'knowledge',
  'sg:hasChunk': 'knowledge',
  'sg:mentions': 'knowledge',
};

export const REL_GROUP_COLORS: Record<string, string> = {
  supply: '#38bdf8',
  engineering: '#a3e635',
  procurement: '#fbbf24',
  production: '#fb923c',
  quality: '#f472b6',
  risk: '#fb7185',
  logistics: '#c084fc',
  knowledge: '#94a3b8',
  org: '#64748b',
};
