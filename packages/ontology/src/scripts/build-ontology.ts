import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELS } from '../models.js';
import { toTurtle, toShacl, ontologySummary } from '../ttl.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../../owl');
mkdirSync(outDir, { recursive: true });

for (const [id, model] of Object.entries(MODELS)) {
  const ttlPath = resolve(outDir, `${id}.ttl`);
  const shaclPath = resolve(outDir, `${id}.shacl.ttl`);
  writeFileSync(ttlPath, toTurtle(model), 'utf8');
  writeFileSync(shaclPath, toShacl(model), 'utf8');

  const summary = ontologySummary(model);
  console.log(
    `[ontology] ${id}: ${summary.classes} classes (${summary.concreteClasses} concrete), ` +
      `${summary.objectProperties} object properties, ${summary.datatypeProperties} datatype properties`,
  );
  console.log(`[ontology] wrote ${ttlPath}`);
  console.log(`[ontology] wrote ${shaclPath}`);
}
