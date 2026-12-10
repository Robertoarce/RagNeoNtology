import type { OntologyModel, OntologyClass, ObjectPropertyDef, DatatypePropertyDef } from './schema.js';

/** Escape a string for a Turtle double-quoted literal. */
function lit(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"@en`;
}

function prefixBlock(model: OntologyModel): string {
  const { prefix, dataPrefix, namespace, dataNamespace } = model;
  const pad = (value: string) => `${value}:`.padEnd(9, ' ');
  return `@prefix ${pad(prefix)}<${namespace}> .
@prefix ${pad(dataPrefix)}<${dataNamespace}> .
@prefix owl:     <http://www.w3.org/2002/07/owl#> .
@prefix rdf:     <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs:    <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd:     <http://www.w3.org/2001/XMLSchema#> .
@prefix skos:    <http://www.w3.org/2004/02/skos/core#> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix sh:      <http://www.w3.org/ns/shacl#> .
`;
}

/** Prefix a bare local name; leave a compact IRI alone. */
function iri(model: OntologyModel, compact: string): string {
  return compact.includes(':') ? compact : `${model.prefix}:${compact}`;
}

function classBlock(model: OntologyModel, cls: OntologyClass): string {
  const lines: string[] = [];
  lines.push(`${iri(model, cls.id)} a owl:Class ;`);
  lines.push(`  rdfs:label ${lit(cls.label)} ;`);
  lines.push(`  rdfs:comment ${lit(cls.comment)} ;`);
  if (cls.parent) lines.push(`  rdfs:subClassOf ${iri(model, cls.parent)} ;`);
  if (cls.keywords?.length) {
    lines.push(`  skos:altLabel ${cls.keywords.map((keyword) => `"${keyword}"@en`).join(', ')} ;`);
  }
  if (cls.abstract) lines.push('  owl:deprecated false ;');
  lines.push(`  dcterms:isPartOf <${model.namespace}> .`);
  return lines.join('\n');
}

function objectPropertyBlock(model: OntologyModel, property: ObjectPropertyDef): string {
  const lines: string[] = [];
  lines.push(`${iri(model, property.id)} a owl:ObjectProperty ;`);
  lines.push(`  rdfs:label ${lit(property.label)} ;`);
  lines.push(`  rdfs:comment ${lit(property.comment)} ;`);
  lines.push(`  rdfs:domain ${iri(model, property.domain)} ;`);
  lines.push(`  rdfs:range ${iri(model, property.range)} ;`);
  if (property.inverse) lines.push(`  owl:inverseOf ${iri(model, property.inverse)} ;`);
  if (property.keywords?.length) {
    lines.push(`  skos:altLabel ${property.keywords.map((keyword) => `"${keyword}"@en`).join(', ')} ;`);
  }
  if (property.derived) lines.push(`  rdfs:isDefinedBy <${model.namespace}materialised-view> ;`);
  lines.push(`  dcterms:isPartOf <${model.namespace}> .`);
  return lines.join('\n');
}

function datatypePropertyBlock(model: OntologyModel, property: DatatypePropertyDef): string {
  return [
    `${iri(model, property.id)} a owl:DatatypeProperty ;`,
    `  rdfs:label ${lit(property.label)} ;`,
    `  rdfs:comment ${lit(property.comment)} ;`,
    `  rdfs:domain ${iri(model, property.domain)} ;`,
    `  rdfs:range ${property.range} .`,
  ].join('\n');
}

/** Serialise an ontology as OWL in Turtle. */
export function toTurtle(model: OntologyModel): string {
  return `# ${model.title} v${model.version}
# ${model.description}
#
# Generated from packages/ontology/src — do not edit by hand.
# Run: pnpm run ontology:build

${prefixBlock(model)}
<${model.namespace}> a owl:Ontology ;
  rdfs:label ${lit(model.title)} ;
  rdfs:comment ${lit(model.description)} ;
  owl:versionInfo "${model.version}" ;
  dcterms:license <https://creativecommons.org/licenses/by/4.0/> ;
  dcterms:creator "SupplyGraph / BakeGraph" ;
  rdfs:seeAlso <${model.namespace}> .

#################################################################
#    Classes
#################################################################

${model.classes.map((cls) => classBlock(model, cls)).join('\n\n')}

#################################################################
#    Object properties
#################################################################

${model.objectProperties.map((property) => objectPropertyBlock(model, property)).join('\n\n')}

#################################################################
#    Datatype properties
#################################################################

${model.datatypeProperties.map((property) => datatypePropertyBlock(model, property)).join('\n\n')}
`;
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
 * sh:minCount 1 with the datatype expected by the ontology. The loader enforces
 * the same required-property list, so the shapes and runtime cannot drift.
 */
export function toShacl(model: OntologyModel): string {
  const shapes = model.classes
    .filter((cls) => !cls.abstract && (cls.requiredProps?.length ?? 0) > 0)
    .map((cls) => {
      const properties = (cls.requiredProps ?? []).map((propId) => {
        const definition = model.datatypeProperties.find(
          (candidate) => candidate.id === `${model.prefix}:${propId}` || candidate.id === propId,
        );
        const datatype = definition ? XSD_OF[definition.range] ?? 'xsd:string' : 'xsd:string';
        const path = definition ? definition.id : `${model.prefix}:${propId}`;
        const name = path.replace(`${model.prefix}:`, '');
        return `  sh:property [
    sh:path ${path} ;
    sh:minCount 1 ;
    sh:datatype ${datatype} ;
    sh:name "${name}" ;
  ] ;
`;
      });
      return `${cls.id}Shape a sh:NodeShape ;
  sh:targetClass ${cls.id} ;
  rdfs:label ${lit(`${cls.label} shape`)} ;
${properties.join('')}  .`;
    });

  return `# SHACL shapes for ${model.title}.
# Generated from packages/ontology/src — do not edit by hand.

${prefixBlock(model)}
<${model.namespace}shapes> a owl:Ontology ;
  rdfs:comment "SHACL shapes derived from the class definitions."@en .

${shapes.join('\n\n')}
`;
}

export function ontologySummary(model: OntologyModel) {
  return {
    title: model.title,
    version: model.version,
    namespace: model.namespace,
    classes: model.classes.length,
    concreteClasses: model.classes.filter((cls) => !cls.abstract).length,
    objectProperties: model.objectProperties.length,
    datatypeProperties: model.datatypeProperties.length,
    generatedFrom: 'packages/ontology/src',
  };
}
