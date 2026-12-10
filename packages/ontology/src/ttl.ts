import type { OntologyModel, OntologyClass, ObjectPropertyDef, DatatypePropertyDef } from './schema.js';
import { CLASSES } from './classes.js';
import { OBJECT_PROPERTIES, DATATYPE_PROPERTIES } from './properties.js';

const PREFIX_BLOCK = `@prefix sg:      <https://w3id.org/supplygraph/ontology#> .
@prefix sgd:     <https://w3id.org/supplygraph/data/> .
@prefix owl:     <http://www.w3.org/2002/07/owl#> .
@prefix rdf:     <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs:    <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd:     <http://www.w3.org/2001/XMLSchema#> .
@prefix skos:    <http://www.w3.org/2004/02/skos/core#> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix sh:      <http://www.w3.org/ns/shacl#> .
`;

/** Escape a string for a Turtle double-quoted literal. */
function lit(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"@en`;
}

function iri(compact: string): string {
  return compact.startsWith('sg:') ? compact : `sg:${compact}`;
}

function classBlock(c: OntologyClass): string {
  const lines: string[] = [];
  lines.push(`${iri(c.id)} a owl:Class ;`);
  lines.push(`  rdfs:label ${lit(c.label)} ;`);
  lines.push(`  rdfs:comment ${lit(c.comment)} ;`);
  if (c.parent) lines.push(`  rdfs:subClassOf ${iri(c.parent)} ;`);
  if (c.keywords?.length) {
    lines.push(`  skos:altLabel ${c.keywords.map((k) => `"${k}"@en`).join(', ')} ;`);
  }
  if (c.abstract) lines.push('  owl:deprecated false ;');
  lines.push(`  dcterms:isPartOf <https://w3id.org/supplygraph/ontology> .`);
  return lines.join('\n');
}

function objectPropertyBlock(p: ObjectPropertyDef): string {
  const lines: string[] = [];
  lines.push(`${iri(p.id)} a owl:ObjectProperty ;`);
  lines.push(`  rdfs:label ${lit(p.label)} ;`);
  lines.push(`  rdfs:comment ${lit(p.comment)} ;`);
  lines.push(`  rdfs:domain ${iri(p.domain)} ;`);
  lines.push(`  rdfs:range ${iri(p.range)} ;`);
  if (p.inverse) lines.push(`  owl:inverseOf ${iri(p.inverse)} ;`);
  if (p.keywords?.length) {
    lines.push(`  skos:altLabel ${p.keywords.map((k) => `"${k}"@en`).join(', ')} ;`);
  }
  if (p.derived) lines.push('  rdfs:isDefinedBy <https://w3id.org/supplygraph/ontology#materialised-view> ;');
  lines.push(`  dcterms:isPartOf <https://w3id.org/supplygraph/ontology> .`);
  return lines.join('\n');
}

function datatypePropertyBlock(p: DatatypePropertyDef): string {
  const lines: string[] = [];
  lines.push(`${iri(p.id)} a owl:DatatypeProperty ;`);
  lines.push(`  rdfs:label ${lit(p.label)} ;`);
  lines.push(`  rdfs:comment ${lit(p.comment)} ;`);
  lines.push(`  rdfs:domain ${iri(p.domain)} ;`);
  lines.push(`  rdfs:range ${p.range} .`);
  return lines.join('\n');
}

/** Serialise the ontology as OWL in Turtle. */
export function toTurtle(model: OntologyModel): string {
  const header = `# ${model.title} v${model.version}
# ${model.description}
#
# Generated from packages/ontology/src/{classes,properties}.ts — do not edit by hand.
# Run: pnpm run ontology:build

${PREFIX_BLOCK}
<https://w3id.org/supplygraph/ontology> a owl:Ontology ;
  rdfs:label ${lit(model.title)} ;
  rdfs:comment ${lit(model.description)} ;
  owl:versionInfo "${model.version}" ;
  dcterms:license <https://creativecommons.org/licenses/by/4.0/> ;
  dcterms:creator "SupplyGraph" ;
  rdfs:seeAlso <https://w3id.org/supplygraph/ontology#supplier> .

#################################################################
#    Classes
#################################################################

${model.classes.map(classBlock).join('\n\n')}

#################################################################
#    Object properties
#################################################################

${model.objectProperties.map(objectPropertyBlock).join('\n\n')}

#################################################################
#    Datatype properties
#################################################################

${model.datatypeProperties.map(datatypePropertyBlock).join('\n\n')}
`;
  return header;
}

const XSD_OF: Record<string, string> = {
  'xsd:string': 'xsd:string',
  'xsd:integer': 'xsd:integer',
  'xsd:decimal': 'xsd:decimal',
  'xsd:boolean': 'xsd:boolean',
  'xsd:date': 'xsd:date',
  'xsd:dateTime': 'xsd:dateTime',
};

/**
 * SHACL shapes for every concrete class: required properties become
 * sh:minCount 1 with the datatype expected by the ontology. The loader uses the
 * same required-property list, so the published shapes and the runtime
 * validation cannot drift.
 */
export function toShacl(model: OntologyModel): string {
  const shapes = model.classes
    .filter((c) => !c.abstract && (c.requiredProps?.length ?? 0) > 0)
    .map((c) => {
      const props = (c.requiredProps ?? []).map((propId) => {
        const def = model.datatypeProperties.find((d) => d.id === `sg:${propId}` || d.id === propId);
        const datatype = def ? XSD_OF[def.range] ?? 'xsd:string' : 'xsd:string';
        const path = def ? def.id : `sg:${propId}`;
        const name = path.replace('sg:', '');
        return `  sh:property [
    sh:path ${path} ;
    sh:minCount 1 ;
    sh:datatype ${datatype} ;
    sh:name "${name}" ;
  ] ;
`;
      });
      return `sg:${c.id.replace('sg:', '')}Shape a sh:NodeShape ;
  sh:targetClass ${c.id} ;
  rdfs:label ${lit(`${c.label} shape`)} ;
${props.join('')}  .`;
    });

  return `# SHACL shapes for the SupplyGraph ontology.
# Generated from packages/ontology/src/classes.ts — do not edit by hand.

@prefix sg:      <https://w3id.org/supplygraph/ontology#> .
@prefix sh:      <http://www.w3.org/ns/shacl#> .
@prefix rdfs:    <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd:     <http://www.w3.org/2001/XMLSchema#> .

<https://w3id.org/supplygraph/ontology#shapes> a owl:Ontology ;
  rdfs:comment "SHACL shapes derived from the SupplyGraph class definitions."@en .

${shapes.join('\n\n')}
`;
}

/** Small helper used by the docs page and the API. */
export function ontologySummary(model: OntologyModel) {
  return {
    title: model.title,
    version: model.version,
    namespace: model.namespace,
    classes: model.classes.length,
    concreteClasses: model.classes.filter((c) => !c.abstract).length,
    objectProperties: model.objectProperties.length,
    datatypeProperties: model.datatypeProperties.length,
    generatedFrom: 'packages/ontology/src',
  };
}

export { CLASSES, OBJECT_PROPERTIES, DATATYPE_PROPERTIES };
