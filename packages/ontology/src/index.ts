import type { OntologyModel, OntologyClass } from './schema.js';
import { activeModel, DOMAIN_ID } from './models.js';

/**
 * The active ontology. One process serves one domain, chosen by the DOMAIN
 * environment variable at startup; every consumer in the workspace reads these
 * bindings, so nothing downstream is domain-aware.
 */
export const ontology: OntologyModel = activeModel;
export const DOMAIN = DOMAIN_ID;

export const NAMESPACE = ontology.namespace;
export const DATA_NAMESPACE = ontology.dataNamespace;
export const PREFIX = ontology.prefix;
export const DATA_PREFIX = ontology.dataPrefix;

export const CLASSES: OntologyClass[] = ontology.classes;
export const CLASS_BY_ID: Map<string, OntologyClass> = new Map(CLASSES.map((cls) => [cls.id, cls]));
export const CONCRETE_CLASSES = CLASSES.filter((cls) => !cls.abstract);

export const OBJECT_PROPERTIES = ontology.objectProperties;
export const DATATYPE_PROPERTIES = ontology.datatypeProperties;
export const OBJECT_PROPERTY_BY_ID = new Map(OBJECT_PROPERTIES.map((property) => [property.id, property]));
export const DATATYPE_PROPERTY_BY_ID = new Map(DATATYPE_PROPERTIES.map((property) => [property.id, property]));
export const TRAVERSABLE_PROPERTIES = OBJECT_PROPERTIES.filter((property) => property.traversal > 0).sort(
  (a, b) => b.traversal - a.traversal,
);

export const ROOT_CLASS = CLASSES.find((cls) => !cls.parent)?.id ?? CLASSES[0]!.id;

/** Depth-first children lookup for class-tree rendering. */
export function childrenOf(parentId: string | undefined): OntologyClass[] {
  return CLASSES.filter((cls) => (cls.parent ?? undefined) === parentId).sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );
}

/** All descendants (inclusive) of a class. */
export function descendantsOf(classId: string): OntologyClass[] {
  const out: OntologyClass[] = [];
  const walk = (id: string) => {
    const self = CLASS_BY_ID.get(id);
    if (self) out.push(self);
    for (const child of CLASSES.filter((cls) => cls.parent === id)) walk(child.id);
  };
  walk(classId);
  return out;
}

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

/** Resolve a compact IRI (`bk:Recipe`) or bare name (`Recipe`) to a class. */
export function resolveClass(idOrName: string): OntologyClass | undefined {
  if (CLASS_BY_ID.has(idOrName)) return CLASS_BY_ID.get(idOrName);
  const prefixed = idOrName.includes(':') ? idOrName : `${PREFIX}:${idOrName}`;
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
  recipe: { label: 'Recipes', color: '#ffb86b' },
  technique: { label: 'Techniques', color: '#69c8ff' },
  equipment: { label: 'Equipment', color: '#b69cff' },
  allergen: { label: 'Allergens', color: '#ff6b6b' },
  occasion: { label: 'Occasions', color: '#f9a8d4' },
  person: { label: 'People', color: '#fcd34d' },
  celestial: { label: 'Bodies', color: '#6fa8ff' },
  mission: { label: 'Missions', color: '#ff9f45' },
  agency: { label: 'Agencies', color: '#4dd6c1' },
  discovery: { label: 'Discoveries', color: '#c084fc' },
} as const;

export * from './schema.js';
export { toTurtle, toShacl, ontologySummary } from './ttl.js';
export { activeModel, MODELS, DOMAIN_ID, DOMAIN_META } from './models.js';
export type { DomainId } from './models.js';
