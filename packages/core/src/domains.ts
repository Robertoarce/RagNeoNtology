import type { GraphEdge, GraphNode } from '@supplygraph/ontology';
import { DOMAIN, PREFIX, resolveClass, type DomainId } from '@supplygraph/ontology';
import { ALL_ENTITY_NODES } from './data/entities.js';
import { ENGINEERING_EDGES, ENGINEERING_NODES } from './data/engineering.js';
import { TRANSACTION_EDGES, TRANSACTION_NODES } from './data/transactions.js';
import supplyCorpus from './data/corpus.json' with { type: 'json' };
import { BAKING_EDGES, BAKING_NODES } from './data-baking/baking.js';
import bakingCorpus from './data-baking/corpus.json' with { type: 'json' };
import { ORBIT_EDGES, ORBIT_NODES } from './data-orbit/orbit.js';
import orbitCorpus from './data-orbit/corpus.json' with { type: 'json' };
import type { SourceDocument } from './graph/dataset.js';

export interface LayerDefinition {
  id: string;
  label: string;
  description: string;
  classes: string[];
}

export interface DomainDefinition {
  id: DomainId;
  brand: { name: string; tagline: string; subtitle: string };
  copy: {
    heroTitle: string;
    heroBody: string;
    sampleQuestion: string;
    searchPlaceholder: string;
    graphTitle: string;
    insightsTitle: string;
    insightsKicker: string;
    badge: string;
    askPlaceholder: string;
    aliasExample: string;
  };
  suggestions: string[];
  layers: LayerDefinition[];
  insightsKind: 'supply' | 'baking' | 'orbit';
  /** Classes whose hand-written labels may contribute single-word aliases. */
  aliasTokenClasses: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  documents: SourceDocument[];
}

const supplyDocuments = (supplyCorpus as { documents: SourceDocument[] }).documents;
const bakingDocuments = (bakingCorpus as { documents: SourceDocument[] }).documents;
const orbitDocuments = (orbitCorpus as { documents: SourceDocument[] }).documents;

const SUPPLY: DomainDefinition = {
  id: 'supply',
  brand: { name: 'SupplyGraph', tagline: 'Ontology · RAG', subtitle: 'Supply chain, procurement and production' },
  copy: {
    heroTitle: 'Answers built from the graph, not only from text.',
    heroBody:
      'SupplyGraph answers procurement and production questions by combining a formal supply-chain ontology, a Neo4j knowledge graph and a document corpus. Every claim is cited — to a graph fact or to the clause in the source document.',
    sampleQuestion: 'Why is the AX-200 build at risk this quarter?',
    searchPlaceholder: 'Supplier, item, order…',
    graphTitle: 'Supply network',
    insightsTitle: 'Where risk lands',
    insightsKicker: 'Impact analysis',
    badge: 'GraphRAG · supply chain',
    askPlaceholder: 'Ask about suppliers, BOM exposure, orders, risk…',
    aliasExample: '“MagTech” becomes sup-magtech',
  },
  suggestions: [
    'If Shenzhen MagTech stops shipping magnets, which products and customers are exposed?',
    'Which items are single-sourced and what revenue depends on them?',
    'Why is the AX-200 build at risk this quarter?',
    'What does the MagTech supply agreement require for buffer stock?',
    'Which suppliers have open quality issues and what is the containment?',
    'Where are the gear sets used and how much stock covers the AX-200?',
    'What is the lead-time gap between the 96-day magnet lead time and the 12-week buffer?',
    'Which risk events are still open and how severe are they?',
  ],
  layers: [
    {
      id: 'supply',
      label: 'Supply network',
      description: 'Suppliers, materials, components and the products and customers they reach.',
      classes: ['sg:StrategicSupplier', 'sg:Supplier', 'sg:RawMaterial', 'sg:Component', 'sg:PackagingMaterial', 'sg:FinishedGood', 'sg:SemiFinished', 'sg:Customer'],
    },
    {
      id: 'procurement',
      label: 'Procurement',
      description: 'Requisitions, RFQs, agreements, purchase orders and the items they cover.',
      classes: ['sg:StrategicSupplier', 'sg:Supplier', 'sg:PurchaseOrder', 'sg:PurchaseOrderLine', 'sg:SupplyAgreement', 'sg:Rfq', 'sg:SupplierQuote', 'sg:Requisition', 'sg:RawMaterial', 'sg:Component', 'sg:FinishedGood'],
    },
    {
      id: 'production',
      label: 'Production',
      description: 'Plants, work centres, production orders and the routings they execute.',
      classes: ['sg:Plant', 'sg:WorkCenter', 'sg:ProductionOrder', 'sg:ProductionPlan', 'sg:Routing', 'sg:Operation', 'sg:FinishedGood', 'sg:Component'],
    },
    {
      id: 'engineering',
      label: 'Engineering',
      description: 'Bills of materials, structure lines and engineering changes.',
      classes: ['sg:BillOfMaterials', 'sg:BOMLine', 'sg:EngineeringChange', 'sg:FinishedGood', 'sg:Component', 'sg:RawMaterial'],
    },
    {
      id: 'risk',
      label: 'Risk',
      description: 'Risk events and everything they touch: suppliers, items, facilities, customers.',
      classes: ['sg:RiskEvent', 'sg:StrategicSupplier', 'sg:Supplier', 'sg:RawMaterial', 'sg:Component', 'sg:FinishedGood', 'sg:Customer', 'sg:Plant', 'sg:NonConformance'],
    },
    {
      id: 'logistics',
      label: 'Logistics',
      description: 'Lots, shipments, carriers, inventory positions and facilities.',
      classes: ['sg:Lot', 'sg:Shipment', 'sg:InventoryPosition', 'sg:Carrier', 'sg:Facility', 'sg:Plant', 'sg:DistributionCenter', 'sg:Warehouse', 'sg:RawMaterial', 'sg:Component', 'sg:FinishedGood', 'sg:Customer'],
    },
    { id: 'all', label: 'Everything', description: 'Every instance in the graph, documents excluded.', classes: [] },
  ],
  insightsKind: 'supply',
  aliasTokenClasses: ['sg:Supplier', 'sg:StrategicSupplier', 'sg:Customer', 'sg:Carrier', 'sg:Person', 'sg:Buyer', 'sg:Planner', 'sg:QualityEngineer', 'sg:RawMaterial', 'sg:Component', 'sg:PackagingMaterial', 'sg:FinishedGood', 'sg:SemiFinished', 'sg:Plant', 'sg:DistributionCenter', 'sg:Warehouse', 'sg:WorkCenter', 'sg:Equipment'],
  nodes: [...ALL_ENTITY_NODES, ...ENGINEERING_NODES, ...TRANSACTION_NODES],
  edges: [...ENGINEERING_EDGES, ...TRANSACTION_EDGES],
  documents: supplyDocuments,
};

const BAKING: DomainDefinition = {
  id: 'baking',
  brand: { name: 'BakeGraph', tagline: 'Recipe · ontology', subtitle: 'Recipes, ingredients and the science of baking' },
  copy: {
    heroTitle: 'Why did the cake sink? The graph knows.',
    heroBody:
      'BakeGraph answers everyday kitchen questions — what swaps for buttermilk, which bakes are safe for a guest with a nut allergy, why the sourdough came out dense — by combining a recipe ontology, a knowledge graph of ingredients, techniques and people, and the baker’s own notes. Every claim is cited.',
    sampleQuestion: 'Which bakes are safe for Nina, who cannot have nuts?',
    searchPlaceholder: 'Recipe, ingredient, technique…',
    graphTitle: 'The kitchen',
    insightsTitle: 'What happens if you run out',
    insightsKicker: 'Kitchen impact',
    badge: 'GraphRAG · home baking',
    askPlaceholder: 'Ask about a recipe, an ingredient, a swap, an allergy…',
    aliasExample: '“buttermilk” becomes ing-buttermilk',
  },
  suggestions: [
    'What can I use instead of buttermilk?',
    'Which bakes are safe for Nina, who cannot have nuts?',
    'Why did my sourdough come out dense?',
    'What do I need to buy for Sunday brunch?',
    'How long does a croissant take from start to finish?',
    'If I run out of eggs, which recipes are affected?',
    'Which recipes can Tom eat, given that he avoids dairy?',
    'What should I bake for the office bake sale?',
  ],
  layers: [
    {
      id: 'kitchen',
      label: 'Recipes',
      description: 'Recipes, the ingredients they use and the techniques they require.',
      classes: ['bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit', 'bk:Ingredient', 'bk:DryIngredient', 'bk:DairyIngredient', 'bk:Leavener', 'bk:Sweetener', 'bk:Fat', 'bk:Flavour', 'bk:Produce', 'bk:Technique'],
    },
    {
      id: 'allergens',
      label: 'Allergens',
      description: 'Who cannot eat what, and which recipes and ingredients that reaches.',
      classes: ['bk:Allergen', 'bk:Person', 'bk:Ingredient', 'bk:DryIngredient', 'bk:DairyIngredient', 'bk:Produce', 'bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit'],
    },
    {
      id: 'occasions',
      label: 'Occasions',
      description: 'What is being baked for whom, and who is coming.',
      classes: ['bk:Occasion', 'bk:Person', 'bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit', 'bk:Cuisine'],
    },
    {
      id: 'pantry',
      label: 'Pantry & shops',
      description: 'Ingredients, what is already in the cupboard, and where the rest comes from.',
      classes: ['bk:Ingredient', 'bk:DryIngredient', 'bk:DairyIngredient', 'bk:Leavener', 'bk:Sweetener', 'bk:Fat', 'bk:Flavour', 'bk:Produce', 'bk:Shop'],
    },
    {
      id: 'process',
      label: 'Process',
      description: 'Techniques, their order, and the equipment they need.',
      classes: ['bk:Technique', 'bk:Equipment', 'bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit'],
    },
    { id: 'all', label: 'Everything', description: 'Every instance in the graph, documents excluded.', classes: [] },
  ],
  insightsKind: 'baking',
  aliasTokenClasses: ['bk:Recipe', 'bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit', 'bk:Ingredient', 'bk:DryIngredient', 'bk:DairyIngredient', 'bk:Leavener', 'bk:Sweetener', 'bk:Fat', 'bk:Flavour', 'bk:Produce', 'bk:Technique', 'bk:Equipment', 'bk:Allergen', 'bk:Person', 'bk:Shop', 'bk:Occasion', 'bk:Cuisine'],
  nodes: BAKING_NODES,
  edges: BAKING_EDGES,
  documents: bakingDocuments,
};

const ORBIT: DomainDefinition = {
  id: 'orbit',
  brand: { name: 'OrbitGraph', tagline: 'Mission · ontology', subtitle: 'Planets, moons and the missions that visited them' },
  copy: {
    heroTitle: 'Who has been where, and what did they find?',
    heroBody:
      'OrbitGraph answers questions about the solar system by combining an ontology of bodies, missions and discoveries with a knowledge graph of what orbits and visits what, and a corpus of mission notes. Every claim is cited.',
    sampleQuestion: 'Which missions have visited Jupiter?',
    searchPlaceholder: 'Planet, moon, mission…',
    graphTitle: 'The solar system',
    insightsTitle: 'Who has been here',
    insightsKicker: 'Mission coverage',
    badge: 'GraphRAG · solar system',
    askPlaceholder: 'Ask about a planet, a moon, a mission…',
    aliasExample: '“Europa” becomes europa',
  },
  suggestions: [
    'Which missions have visited Jupiter?',
    'What did Cassini discover at Saturn?',
    'Which moons of Saturn are in this graph?',
    'Has anything ever landed on Titan?',
    'Which missions are still active?',
    'Which spacecraft visited all four giant planets?',
    'What did New Horizons find at Pluto?',
    'Why is Europa considered the best place to look for life?',
  ],
  layers: [
    {
      id: 'system',
      label: 'Solar system',
      description: 'The Sun, the planets, the dwarf planets and their moons.',
      classes: ['og:CelestialBody', 'og:Star', 'og:Planet', 'og:DwarfPlanet', 'og:Moon'],
    },
    {
      id: 'missions',
      label: 'Missions',
      description: 'Spacecraft, the agencies that ran them and where they went.',
      classes: ['og:Mission', 'og:Flyby', 'og:Orbiter', 'og:Lander', 'og:Rover', 'og:Agency', 'og:Program', 'og:Star', 'og:Planet', 'og:DwarfPlanet', 'og:Moon'],
    },
    {
      id: 'exploration',
      label: 'Discoveries',
      description: 'What was found, where, and by which mission.',
      classes: ['og:Discovery', 'og:Mission', 'og:Flyby', 'og:Orbiter', 'og:Lander', 'og:Rover', 'og:Planet', 'og:DwarfPlanet', 'og:Moon', 'og:Star'],
    },
    { id: 'all', label: 'Everything', description: 'Every instance in the graph, documents excluded.', classes: [] },
  ],
  insightsKind: 'orbit',
  aliasTokenClasses: [
    'og:Star',
    'og:Planet',
    'og:DwarfPlanet',
    'og:Moon',
    'og:Flyby',
    'og:Orbiter',
    'og:Lander',
    'og:Rover',
    'og:Agency',
    'og:Program',
    'og:Discovery',
  ],
  nodes: ORBIT_NODES,
  edges: ORBIT_EDGES,
  documents: orbitDocuments,
};

export const DOMAINS: Record<DomainId, DomainDefinition> = { supply: SUPPLY, baking: BAKING, orbit: ORBIT };

export function activeDomain(): DomainDefinition {
  return DOMAINS[DOMAIN]!;
}

/** Compact IRI for a relation by its local name in the active ontology. */
export function relationId(local: string): string {
  return `${PREFIX}:${local}`;
}

/** The document and chunk classes of the active ontology — excluded from graph traversal. */
export function documentClassIds(): string[] {
  return [resolveClass('Document')?.id, resolveClass('DocumentChunk')?.id].filter(
    (id): id is string => !!id,
  );
}

/** The active ontology's document class, used when the loader builds chunk nodes. */
export function documentClass(): string {
  return resolveClass('Document')?.id ?? 'sg:Document';
}

export function documentChunkClass(): string {
  return resolveClass('DocumentChunk')?.id ?? 'sg:DocumentChunk';
}