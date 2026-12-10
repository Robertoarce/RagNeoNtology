import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';

/**
 * One URL, three fully isolated domains.
 *
 * Each domain runs as its own API process against its own graph, and this
 * gateway picks one per browser session from a cookie. Nothing is merged: a
 * request either goes to the baking process or to the supply process, never
 * to both. Switching domains reloads the page, so no state can leak across.
 */

export interface DomainRoute {
  id: 'baking' | 'supply' | 'orbit';
  label: string;
  blurb: string;
  port: number;
  color: string;
  backend: 'neo4j' | 'memory';
  graphPort?: number;
}

export const DOMAIN_ROUTES: DomainRoute[] = [
  {
    id: 'baking',
    label: 'BakeGraph',
    blurb: 'Recipes, ingredients, allergens',
    port: 8791,
    color: '#ffb64d',
    backend: 'neo4j',
    graphPort: 7688,
  },
  {
    id: 'supply',
    label: 'SupplyGraph',
    blurb: 'Suppliers, BOM exposure, risk',
    port: 8792,
    color: '#d8ff3e',
    backend: 'neo4j',
    graphPort: 7687,
  },
  {
    id: 'orbit',
    label: 'OrbitGraph',
    blurb: 'Planets, moons, missions',
    port: 8793,
    color: '#7aa2ff',
    backend: 'memory',
  },
];

const DEFAULT_DOMAIN = DOMAIN_ROUTES[0]!.id;
const COOKIE = 'sg-domain';
const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const SPAWN = process.env.GATEWAY_NO_SPAWN !== '1';
const WEB_DIST = fileURLToPath(new URL('../../web/dist', import.meta.url));
const API_ENTRY = fileURLToPath(new URL('../../api/dist/server.js', import.meta.url));

const children: ChildProcess[] = [];

function spawnDomain(route: DomainRoute): void {
  if (!existsSync(API_ENTRY)) {
    console.error(`[gateway] ${API_ENTRY} missing — run pnpm build first`);
    return;
  }
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DOMAIN: route.id,
    PORT: String(route.port),
    HOST: '127.0.0.1',
    GRAPH_BACKEND: route.backend === 'memory' ? 'memory' : 'auto',
    LOG_LEVEL: 'warn',
  };
  if (route.graphPort) env.NEO4J_URI = `bolt://localhost:${route.graphPort}`;

  const child = spawn(process.execPath, [API_ENTRY], { env, stdio: ['ignore', 'inherit', 'inherit'] });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) console.error(`[gateway] ${route.id} exited with ${code}`);
  });
  children.push(child);
  console.log(`[gateway] started ${route.id} on :${route.port} (${route.backend})`);
}

function readCookie(header: string | undefined): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function domainFor(header: string | undefined): DomainRoute {
  const id = readCookie(header);
  return DOMAIN_ROUTES.find((route) => route.id === id) ?? DOMAIN_ROUTES[0]!;
}

async function online(route: DomainRoute): Promise<{ online: boolean; backend?: string; nodes?: number; classes?: number }> {
  try {
    const response = await fetch(`http://127.0.0.1:${route.port}/api/health`, {
      signal: AbortSignal.timeout(900),
    });
    if (!response.ok) return { online: false };
    const payload = (await response.json()) as {
      backend: string;
      stats: { nodes: number };
      ontology: { classes: number };
    };
    return {
      online: true,
      backend: payload.backend,
      nodes: payload.stats.nodes,
      classes: payload.ontology.classes,
    };
  } catch {
    return { online: false };
  }
}

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'warn' } });

// ── domain directory ────────────────────────────────────────────────────────
app.get('/api/gateway/domains', async () => {
  const active = DEFAULT_DOMAIN;
  const rows = await Promise.all(
    DOMAIN_ROUTES.map(async (route) => ({ ...route, ...(await online(route)), active: route.id === active })),
  );
  return { domains: rows, cookie: COOKIE };
});

// ── switch domain ───────────────────────────────────────────────────────────
app.get('/switch/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  if (!DOMAIN_ROUTES.some((route) => route.id === id)) {
    reply.code(404).send({ error: `Unknown domain ${id}` });
    return;
  }
  reply.header(
    'set-cookie',
    `${COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; SameSite=Lax`,
  );
  reply.redirect(`/`, 302);
});

// ── proxy everything else under /api ────────────────────────────────────────
app.all('/api/*', async (request, reply) => {
  const route = domainFor(request.headers.cookie);
  const url = `http://127.0.0.1:${route.port}${request.raw.url ?? request.url}`;
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== undefined;

  try {
    const response = await fetch(url, {
      method: request.method,
      headers: {
        'content-type': 'application/json',
        'x-domain': route.id,
        cookie: request.headers.cookie ?? '',
      },
      body: hasBody ? JSON.stringify(request.body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    reply.code(response.status).type(response.headers.get('content-type') ?? 'application/json');
    return reply.send(text);
  } catch (error) {
    reply.code(502);
    return {
      error: `${route.label} is not responding on port ${route.port}. Start it with pnpm start.`,
      detail: (error as Error).message,
    };
  }
});

// ── the app ─────────────────────────────────────────────────────────────────
// `/?domain=orbit` selects a domain and serves the shell in one round trip;
// that is what makes deep links and screenshot runs deterministic.
/** `?domain=x` on any SPA route pins the choice in a cookie for the session. */
function applyDomainParam(
  request: { query: unknown },
  reply: { header: (key: string, value: string) => unknown },
): void {
  const requested = (request.query as { domain?: string } | undefined)?.domain;
  const match = DOMAIN_ROUTES.find((route) => route.id === requested);
  if (match) {
    reply.header(
      'set-cookie',
      `${COOKIE}=${encodeURIComponent(match.id)}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  }
}

app.get('/', async (request, reply) => {
  if (!existsSync(WEB_DIST)) {
    reply.type('text/plain');
    return 'Web client not built. Run `pnpm build`.';
  }
  const requested = (request.query as { domain?: string }).domain;
  const match = DOMAIN_ROUTES.find((route) => route.id === requested);
  if (match) {
    reply.header('set-cookie', `${COOKIE}=${encodeURIComponent(match.id)}; Path=/; Max-Age=31536000; SameSite=Lax`);
  }
  return reply.sendFile('index.html');
});

if (existsSync(WEB_DIST)) {
  await app.register(fastifyStatic, { root: WEB_DIST, wildcard: true, index: false });
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.code(404).send({ error: `Unknown API route ${request.url}` });
      return;
    }
    const route = domainFor(request.headers.cookie);
    reply.header('x-domain', route.id);
    applyDomainParam(request, reply);
    return reply.sendFile('index.html');
  });
} else {
  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({ error: 'Web client not built. Run `pnpm build`.' });
  });
}

const shutdown = () => {
  for (const child of children) child.kill();
  void app.close().then(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (SPAWN) for (const route of DOMAIN_ROUTES) spawnDomain(route);

await app.listen({ port: PORT, host: HOST });
console.log(`[gateway] http://localhost:${PORT} — domains: ${DOMAIN_ROUTES.map((r) => r.id).join(', ')}`);
