import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  // The workspace packages ship TypeScript source, so they must be bundled in.
  noExternal: ['@supplygraph/core', '@supplygraph/ontology'],
  external: ['neo4j-driver'],
});
