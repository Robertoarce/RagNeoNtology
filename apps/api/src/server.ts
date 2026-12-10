import Fastify, { type FastifyError } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { registerRoutes } from './routes.js';
import { getRuntime } from '@supplygraph/core';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const WEB_DIST = fileURLToPath(new URL('../../web/dist', import.meta.url));

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport: undefined,
  },
  bodyLimit: 2 * 1024 * 1024,
});

await app.register(cors, { origin: true, methods: ['GET', 'POST', 'OPTIONS'] });

app.get('/', async (_request, reply) => {
  if (!existsSync(WEB_DIST)) {
    reply.type('text/plain');
    return [
      'SupplyGraph API is running.',
      '',
      'The web client has not been built yet. Run `pnpm build` (or `pnpm dev` for the',
      'Vite dev server on http://localhost:5173) and reload.',
      '',
      'API endpoints: /api/health, /api/graph, /api/ask, /api/impact, /api/ontology',
    ].join('\n');
  }
  return reply.sendFile('index.html');
});

registerRoutes(app);

if (existsSync(WEB_DIST)) {
  // wildcard: true serves any file under dist dynamically (hashed asset names
  // change on every build); index: false leaves "/" to the handler above.
  await app.register(fastifyStatic, { root: WEB_DIST, wildcard: true, index: false });
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.code(404).send({ error: `Unknown API route ${request.url}` });
      return;
    }
    return reply.sendFile('index.html');
  });
} else {
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.code(404).send({ error: `Unknown API route ${request.url}` });
      return;
    }
    reply.code(404).send({ error: 'Web client not built. Run `pnpm build`.' });
  });
}

app.setErrorHandler((error: FastifyError, request, reply) => {
  request.log.error({ err: error }, 'request failed');
  const status = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
  reply.code(status).send({ error: error.message });
});

const close = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGINT', close);
process.on('SIGTERM', close);

try {
  await app.listen({ port: PORT, host: HOST });
  const runtime = await getRuntime();
  const stats = await runtime.store.stats();
  app.log.info(
    `SupplyGraph ready on http://localhost:${PORT} — backend=${runtime.backend} entities=${stats.nodes} edges=${stats.edges} chunks=${stats.chunks}`,
  );
  if (runtime.warning) app.log.warn(runtime.warning);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
