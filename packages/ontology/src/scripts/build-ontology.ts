import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ontology } from '../index.js';
import { toTurtle, toShacl, ontologySummary } from '../ttl.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../../owl');
mkdirSync(outDir, { recursive: true });

const ttlPath = resolve(outDir, 'supply-chain.ttl');
const shaclPath = resolve(outDir, 'supply-chain.shacl.ttl');

writeFileSync(ttlPath, toTurtle(ontology), 'utf8');
writeFileSync(shaclPath, toShacl(ontology), 'utf8');

const s = ontologySummary(ontology);
console.log(
  `[ontology] wrote ${ttlPath}\n[ontology] wrote ${shaclPath}\n[ontology] ${s.classes} classes (${s.concreteClasses} concrete), ${s.objectProperties} object properties, ${s.datatypeProperties} datatype properties`,
);
