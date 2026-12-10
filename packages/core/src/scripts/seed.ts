import { runSeed } from '../seed.js';

const started = Date.now();
runSeed()
  .then(() => {
    console.log(`[seed] finished in ${Date.now() - started}ms`);
  })
  .catch((error: unknown) => {
    console.error('[seed] failed:', error instanceof Error ? error.message : error);
    if (error instanceof Error && error.message.includes('ECONNREFUSED')) {
      console.error('[seed] hint: start Neo4j first with `pnpm neo4j:up`');
    }
    process.exitCode = 1;
  });
