import type { GraphStore, NodeDTO, SubgraphDTO } from './store/types.js';
import { documentClassIds } from './domains.js';

/**
 * Orbit analytics — the same "what does this reach?" question, asked about a
 * planet instead of a supplier. Who has been here, what did they find, and
 * which agency got there first.
 */

const BODY_CLASSES = ['og:Star', 'og:Planet', 'og:DwarfPlanet', 'og:Moon'];
const MISSION_CLASSES = ['og:Mission', 'og:Flyby', 'og:Orbiter', 'og:Lander', 'og:Rover'];
const EXCLUDED = documentClassIds();

export interface OrbitBodyRow {
  body: NodeDTO;
  moons: number;
  missions: number;
  discoveries: number;
}

export interface AgencyCoverage {
  agency: NodeDTO;
  missions: number;
  bodies: NodeDTO[];
}

export interface OrbitOverview {
  bodies: OrbitBodyRow[];
  agencies: AgencyCoverage[];
  activeMissions: number;
  totalMissions: number;
  totalDiscoveries: number;
}

export interface OrbitBodyDetail {
  body: NodeDTO;
  subgraph: SubgraphDTO;
  parent: NodeDTO | null;
  moons: NodeDTO[];
  missions: NodeDTO[];
  discoveries: NodeDTO[];
  agencies: NodeDTO[];
  metrics: {
    moons: number;
    missions: number;
    discoveries: number;
    agencies: number;
    distanceAu: number;
  };
}

async function listAll(store: GraphStore, classes: string[], limit = 200): Promise<NodeDTO[]> {
  const rows = await Promise.all(classes.map((classId) => store.listByClass(classId, limit)));
  const unique = new Map<string, NodeDTO>();
  for (const node of rows.flat()) unique.set(node.id, node);
  return [...unique.values()];
}

/** Bodies with their mission and discovery counts, plus agency coverage. */
export async function orbitOverview(store: GraphStore): Promise<OrbitOverview> {
  const [bodies, missions, agencies, discoveries] = await Promise.all([
    listAll(store, BODY_CLASSES, 300),
    listAll(store, MISSION_CLASSES, 300),
    store.listByClass('og:Agency', 50),
    store.listByClass('og:Discovery', 200),
  ]);

  const missionGraph = missions.length
    ? await store.neighbors(
        missions.map((mission) => mission.id),
        { depth: 1, limit: 600, includeClasses: [...BODY_CLASSES, 'og:Agency'], excludeClasses: EXCLUDED },
      )
    : { nodes: [], edges: [] };

  const bodyStats = new Map<string, { missions: number; discoveries: number; moons: number }>();
  for (const body of bodies) bodyStats.set(body.id, { missions: 0, discoveries: 0, moons: 0 });

  const agencyByMission = new Map<string, string>();
  for (const edge of missionGraph.edges) {
    if (edge.rel === 'og:visited' && bodyStats.has(edge.target)) {
      bodyStats.get(edge.target)!.missions += 1;
    }
    if (edge.rel === 'og:operatedBy') agencyByMission.set(edge.source, edge.target);
  }

  // Moons in the graph, counted from the bodies' own neighbourhood.
  const bodyGraph = bodies.length
    ? await store.neighbors(
        bodies.map((body) => body.id),
        { depth: 1, limit: 500, includeClasses: ['og:Moon'], excludeClasses: EXCLUDED },
      )
    : { nodes: [], edges: [] };
  for (const edge of bodyGraph.edges) {
    if (edge.rel === 'og:orbits' && bodyStats.has(edge.target)) {
      bodyStats.get(edge.target)!.moons += 1;
    }
  }

  const discoveryGraph = discoveries.length
    ? await store.neighbors(
        discoveries.map((discovery) => discovery.id),
        { depth: 1, limit: 300, includeClasses: BODY_CLASSES, excludeClasses: EXCLUDED },
      )
    : { nodes: [], edges: [] };
  for (const edge of discoveryGraph.edges) {
    if (edge.rel === 'og:aboutBody' && bodyStats.has(edge.target)) {
      bodyStats.get(edge.target)!.discoveries += 1;
    }
  }

  const agencyCoverage: AgencyCoverage[] = agencies.map((agency) => {
    const memberIds = new Set(
      [...agencyByMission.entries()].filter(([, agencyId]) => agencyId === agency.id).map(([missionId]) => missionId),
    );
    const reached = new Set(
      missionGraph.edges
        .filter((edge) => edge.rel === 'og:visited' && memberIds.has(edge.source))
        .map((edge) => edge.target),
    );
    return {
      agency,
      missions: memberIds.size,
      bodies: bodies.filter((body) => reached.has(body.id)),
    };
  });

  return {
    bodies: bodies
      .map((body) => ({
        body,
        moons: bodyStats.get(body.id)?.moons ?? 0,
        missions: bodyStats.get(body.id)?.missions ?? 0,
        discoveries: bodyStats.get(body.id)?.discoveries ?? 0,
      }))
      .sort((a, b) => Number(a.body.props.distanceAu ?? 0) - Number(b.body.props.distanceAu ?? 0)),
    agencies: agencyCoverage.sort((a, b) => b.missions - a.missions),
    activeMissions: missions.filter((mission) => mission.props.status === 'active').length,
    totalMissions: missions.length,
    totalDiscoveries: discoveries.length,
  };
}

/** Everything attached to one body: moons, missions, discoveries, agencies. */
export async function orbitBody(store: GraphStore, bodyId: string): Promise<OrbitBodyDetail | null> {
  const body = await store.getNode(bodyId);
  if (!body) return null;

  const subgraph = await store.neighbors([bodyId], {
    depth: 2,
    limit: 200,
    includeClasses: [...BODY_CLASSES, ...MISSION_CLASSES, 'og:Agency', 'og:Discovery', 'og:Program'],
    excludeClasses: EXCLUDED,
  });

  const nodeById = new Map(subgraph.nodes.map((node) => [node.id, node]));
  const idsOf = (rel: string) =>
    new Set(subgraph.edges.filter((edge) => edge.rel === rel && edge.target === bodyId).map((edge) => edge.source));

  // Two hops also reach bodies through a shared mission — a spacecraft that
  // visited Jupiter and Triton makes Triton a neighbour. Membership is decided
  // by the direct edge only.
  const missionIds = idsOf('og:visited');
  const moonIds = idsOf('og:orbits');
  const discoveryIds = idsOf('og:aboutBody');

  const missions = subgraph.nodes
    .filter((node) => missionIds.has(node.id))
    .sort((a, b) => Number(a.props.launchYear ?? 0) - Number(b.props.launchYear ?? 0));
  const moons = subgraph.nodes.filter((node) => moonIds.has(node.id));
  const discoveries = subgraph.nodes.filter((node) => discoveryIds.has(node.id));

  const agencyIds = new Set(
    subgraph.edges
      .filter((edge) => edge.rel === 'og:operatedBy' && missionIds.has(edge.source))
      .map((edge) => edge.target),
  );
  const agencies = subgraph.nodes.filter((node) => agencyIds.has(node.id));

  const parentEdge = subgraph.edges.find((edge) => edge.rel === 'og:orbits' && edge.source === bodyId);
  const parent = parentEdge ? nodeById.get(parentEdge.target) ?? null : null;

  // Keep only the body's real neighbourhood so the drawing matches the tables.
  const kept = new Set<string>([bodyId, ...missionIds, ...moonIds, ...discoveryIds, ...agencyIds]);
  if (parent) kept.add(parent.id);
  const focused: SubgraphDTO = {
    nodes: subgraph.nodes.filter((node) => kept.has(node.id)),
    edges: subgraph.edges.filter((edge) => kept.has(edge.source) && kept.has(edge.target)),
  };

  return {
    body,
    subgraph: focused,
    parent,
    moons,
    missions,
    discoveries,
    agencies,
    metrics: {
      moons: moons.length,
      missions: missions.length,
      discoveries: discoveries.length,
      agencies: agencies.length,
      distanceAu: Number(body.props.distanceAu ?? 0),
    },
  };
}
