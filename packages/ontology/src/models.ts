import type { OntologyModel } from './schema.js';
import { CLASSES as SUPPLY_CLASSES } from './classes.js';
import { OBJECT_PROPERTIES as SUPPLY_OBJECTS, DATATYPE_PROPERTIES as SUPPLY_DATA } from './properties.js';
import { BAKING_CLASSES } from './baking/classes.js';
import { BAKING_OBJECTS, BAKING_DATA } from './baking/properties.js';
import { ORBIT_CLASSES } from './orbit/classes.js';
import { ORBIT_OBJECTS, ORBIT_DATA } from './orbit/properties.js';

export type DomainId = 'supply' | 'baking' | 'orbit';

export const supplyModel: OntologyModel = {
  namespace: 'https://w3id.org/supplygraph/ontology#',
  dataNamespace: 'https://w3id.org/supplygraph/data/',
  prefix: 'sg',
  dataPrefix: 'sgd',
  title: 'SupplyGraph Supply Chain Ontology',
  version: '1.0.0',
  description:
    'An OWL ontology for ontology-grounded retrieval over procurement, production and logistics data. It defines the parties, items, facilities, orders, risks and documents that make up a supply chain, together with the relationships that may be traversed when building a retrieval context.',
  classes: SUPPLY_CLASSES,
  objectProperties: SUPPLY_OBJECTS,
  datatypeProperties: SUPPLY_DATA,
};

export const bakingModel: OntologyModel = {
  namespace: 'https://w3id.org/bakegraph/ontology#',
  dataNamespace: 'https://w3id.org/bakegraph/data/',
  prefix: 'bk',
  dataPrefix: 'bkd',
  title: 'BakeGraph Home Baking Ontology',
  version: '1.0.0',
  description:
    'An OWL ontology for an everyday cooking assistant. It models recipes, the ingredients they consume, the allergens those ingredients carry, the techniques that order the work, the equipment with its limits, and the people at the table who have to be kept safe.',
  classes: BAKING_CLASSES,
  objectProperties: BAKING_OBJECTS,
  datatypeProperties: BAKING_DATA,
};

export const orbitModel: OntologyModel = {
  namespace: 'https://w3id.org/orbitgraph/ontology#',
  dataNamespace: 'https://w3id.org/orbitgraph/data/',
  prefix: 'og',
  dataPrefix: 'ogd',
  title: 'OrbitGraph Solar System Ontology',
  version: '1.0.0',
  description:
    'An OWL ontology for a solar-system knowledge assistant. It models celestial bodies and what orbits what, the missions that visited them, the agencies and programmes behind those missions, and the discoveries they made — so "which missions have been to Jupiter?" is a traversal, not a text search.',
  classes: ORBIT_CLASSES,
  objectProperties: ORBIT_OBJECTS,
  datatypeProperties: ORBIT_DATA,
};

export const MODELS: Record<DomainId, OntologyModel> = {
  supply: supplyModel,
  baking: bakingModel,
  orbit: orbitModel,
};

/**
 * The ontology this process serves, selected once at startup.
 *
 * `process` is read through `globalThis` so this module stays importable (and
 * type-checkable) from the browser bundle, which only needs the types.
 */
const env = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env;
const requested = env?.DOMAIN as DomainId | undefined;
export const DOMAIN_ID: DomainId = requested && requested in MODELS ? requested : 'baking';
export const activeModel: OntologyModel = MODELS[DOMAIN_ID];

export const DOMAIN_META: Record<DomainId, { name: string; tagline: string; subtitle: string }> = {
  supply: {
    name: 'SupplyGraph',
    tagline: 'Ontology · RAG',
    subtitle: 'Supply chain, procurement and production',
  },
  baking: {
    name: 'BakeGraph',
    tagline: 'Recipe · ontology',
    subtitle: 'Recipes, ingredients and the science of baking',
  },
  orbit: {
    name: 'OrbitGraph',
    tagline: 'Mission · ontology',
    subtitle: 'Planets, moons and the missions that visited them',
  },
};
