/**
 * Ontology schema types.
 *
 * The ontology is the single source of truth for:
 *  - how instances are modelled in the knowledge graph (labels, required properties)
 *  - which relationships are legal (domain / range) and therefore traversable by retrieval
 *  - how the UI colours, shapes and groups nodes
 *  - the published OWL/Turtle artefact and the SHACL shapes
 */

export type XsdType =
  | 'xsd:string'
  | 'xsd:integer'
  | 'xsd:decimal'
  | 'xsd:boolean'
  | 'xsd:date'
  | 'xsd:dateTime';

/** Broad visual grouping, used by the UI to colour and cluster the graph. */
export type ClassGroup =
  | 'party'
  | 'item'
  | 'facility'
  | 'procurement'
  | 'production'
  | 'logistics'
  | 'knowledge'
  | 'risk'
  // baking domain
  | 'recipe'
  | 'technique'
  | 'equipment'
  | 'allergen'
  | 'occasion'
  | 'person'
  // orbit domain
  | 'celestial'
  | 'mission'
  | 'agency'
  | 'discovery';

export type CytoscapeShape =
  | 'ellipse'
  | 'triangle'
  | 'rectangle'
  | 'round-rectangle'
  | 'cut-rectangle'
  | 'barrel'
  | 'rhomboid'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'round-hexagon'
  | 'octagon'
  | 'star'
  | 'tag'
  | 'vee';

export interface OntologyClass {
  /** Compact IRI, e.g. `sg:Supplier`. */
  id: string;
  label: string;
  /** Human readable definition, published as rdfs:comment. */
  comment: string;
  /** Parent compact IRI. Omit on the root class. */
  parent?: string;
  /** Abstract classes are never instantiated. */
  abstract?: boolean;
  group: ClassGroup;
  shape: CytoscapeShape;
  /** Alt labels, used for entity linking and full-text search. */
  keywords?: string[];
  /** Properties every instance of this class must carry (validated on seed). */
  requiredProps?: string[];
  /** Ordering hint inside the class tree. */
  order?: number;
}

export interface ObjectPropertyDef {
  id: string;
  label: string;
  comment: string;
  domain: string;
  range: string;
  inverse?: string;
  /** e.g. `1..1`, `0..*` */
  cardinality?: string;
  /** Materialised shortcut edge (e.g. product -> material through the BOM). */
  derived?: boolean;
  /**
   * Retrieval traversal weight in [0,1]. 0 means the relation is metadata and
   * is never used to expand a retrieved context subgraph.
   */
  traversal: number;
  keywords?: string[];
}

export interface DatatypePropertyDef {
  id: string;
  label: string;
  comment: string;
  domain: string;
  range: XsdType;
  unit?: string;
  /** Columns that the UI shows in the node inspector. */
  display?: 'title' | 'subtitle' | 'badge' | 'detail';
  /** Higher values are more "important" (sorting in tables / inspector). */
  weight?: number;
}

export interface OntologyModel {
  /** Base IRI for classes and properties. */
  namespace: string;
  /** Base IRI for instance data. */
  dataNamespace: string;
  prefix: string;
  dataPrefix: string;
  title: string;
  version: string;
  description: string;
  classes: OntologyClass[];
  objectProperties: ObjectPropertyDef[];
  datatypeProperties: DatatypePropertyDef[];
}

/** A single node in the seeded knowledge graph. */
export interface GraphNode {
  id: string;
  /** Ontology class compact IRI, e.g. `sg:Supplier`. */
  type: string;
  label: string;
  props: Record<string, string | number | boolean | null>;
  /** Free text used for full-text indexing (summary, aliases, ...). */
  description?: string;
}

/** A single edge. `rel` is the compact IRI of an object property. */
export interface GraphEdge {
  from: string;
  rel: string;
  to: string;
  props?: Record<string, string | number | boolean | null>;
}

export interface GraphDataset {
  nodes: GraphNode[];
  edges: GraphEdge[];
}
