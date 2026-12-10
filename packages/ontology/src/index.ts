import type { OntologyModel } from './schema.js';
import { CLASSES, CLASS_BY_ID, childrenOf, descendantsOf, ancestorsOf, CONCRETE_CLASSES } from './classes.js';
import { OBJECT_PROPERTIES, DATATYPE_PROPERTIES, OBJECT_PROPERTY_BY_ID, TRAVERSABLE_PROPERTIES } from './properties.js';

export const NAMESPACE = 'https://w3id.org/supplygraph/ontology#';
export const DATA_NAMESPACE = 'https://w3id.org/supplygraph/data/';

export const ontology: OntologyModel = {
  namespace: NAMESPACE,
  dataNamespace: DATA_NAMESPACE,
  prefix: 'sg',
  dataPrefix: 'sgd',
  title: 'SupplyGraph Supply Chain Ontology',
  version: '1.0.0',
  description:
    'An OWL ontology for ontology-grounded retrieval over procurement, production and logistics data. It defines the parties, items, facilities, orders, risks and documents that make up a supply chain, together with the relationships that may be traversed when building a retrieval context.',
  classes: CLASSES,
  objectProperties: OBJECT_PROPERTIES,
  datatypeProperties: DATATYPE_PROPERTIES,
};

export * from './schema.js';
export { CLASSES, CLASS_BY_ID, childrenOf, descendantsOf, ancestorsOf, CONCRETE_CLASSES };
export { OBJECT_PROPERTIES, DATATYPE_PROPERTIES, OBJECT_PROPERTY_BY_ID, TRAVERSABLE_PROPERTIES };
export { toTurtle, toShacl } from './ttl.js';

/** Resolve a compact IRI (`sg:Supplier`) or bare name (`Supplier`) to a class. */
export function resolveClass(idOrName: string): (typeof CLASSES)[number] | undefined {
  if (CLASS_BY_ID.has(idOrName)) return CLASS_BY_ID.get(idOrName);
  const prefixed = idOrName.startsWith('sg:') ? idOrName : `sg:${idOrName}`;
  return CLASS_BY_ID.get(prefixed);
}

/** Group lookup used by the UI legend. */
export const CLASS_GROUPS = {
  party: { label: 'Parties', color: '#38bdf8' },
  item: { label: 'Items', color: '#a3e635' },
  facility: { label: 'Facilities', color: '#2dd4bf' },
  procurement: { label: 'Procurement', color: '#fbbf24' },
  production: { label: 'Production', color: '#fb923c' },
  logistics: { label: 'Logistics', color: '#c084fc' },
  knowledge: { label: 'Knowledge', color: '#94a3b8' },
  risk: { label: 'Risk', color: '#fb7185' },
} as const;
