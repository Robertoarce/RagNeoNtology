import type { GraphEdge, GraphNode } from '@supplygraph/ontology';

/**
 * OrbitGraph demo dataset — the solar system, at the resolution a general
 * reader would want: the Sun, eight planets, three dwarf planets, twelve moons,
 * sixteen missions, three agencies, four programmes and six discoveries.
 */

type BodyRow = [
  id: string,
  type: string,
  label: string,
  radiusKm: number,
  distanceAu: number,
  periodDays: number,
  tempC: number,
  moons: number,
  description: string,
];

const BODY_ROWS: BodyRow[] = [
  ['sun', 'og:Star', 'The Sun', 696340, 0, 0, 5505, 0,
    'A G-type main-sequence star holding 99.86% of the mass of the solar system. Everything else orbits it.'],
  ['mercury', 'og:Planet', 'Mercury', 2439.7, 0.387, 88, 167, 0,
    'Smallest planet, no atmosphere to speak of, and the largest temperature swing in the solar system.'],
  ['venus', 'og:Planet', 'Venus', 6051.8, 0.723, 224.7, 464, 0,
    'A runaway greenhouse: hot enough to melt lead at the surface, under clouds of sulphuric acid.'],
  ['earth', 'og:Planet', 'Earth', 6371, 1, 365.25, 15, 1,
    'The only body known to have liquid water on its surface and life.'],
  ['mars', 'og:Planet', 'Mars', 3389.5, 1.524, 687, -65, 2,
    'Thin CO2 atmosphere, polar ice caps, and the most-visited surface after the Moon.'],
  ['jupiter', 'og:Planet', 'Jupiter', 69911, 5.203, 4333, -110, 95,
    'A gas giant with a storm larger than Earth and a system of four large moons.'],
  ['saturn', 'og:Planet', 'Saturn', 58232, 9.537, 10759, -140, 146,
    'Ring system of ice and rock, and a moon with a thick nitrogen atmosphere.'],
  ['uranus', 'og:Planet', 'Uranus', 25362, 19.19, 30687, -195, 28,
    'An ice giant tipped on its side, so its poles take turns facing the Sun.'],
  ['neptune', 'og:Planet', 'Neptune', 24622, 30.07, 60190, -200, 16,
    'The furthest planet, found by mathematics before it was seen.'],
  ['pluto', 'og:DwarfPlanet', 'Pluto', 1188.3, 39.48, 90560, -225, 5,
    'Demoted in 2006, then photographed properly in 2015. It has a heart-shaped nitrogen glacier.'],
  ['ceres', 'og:DwarfPlanet', 'Ceres', 469.7, 2.77, 1682, -105, 0,
    'The largest object in the asteroid belt and the first dwarf planet visited by a spacecraft.'],
  ['eris', 'og:DwarfPlanet', 'Eris', 1163, 67.8, 203830, -231, 1,
    'More massive than Pluto; its discovery is what forced the 2006 redefinition of "planet".'],

  ['luna', 'og:Moon', 'The Moon', 1737.4, 1, 27.3, -20, 0,
    'Earth’s only natural satellite, and the only body beyond Earth that people have walked on.'],
  ['phobos', 'og:Moon', 'Phobos', 11.3, 1.524, 0.32, -40, 0,
    'The larger of Mars’ two moons; it orbits faster than Mars rotates and is slowly falling inward.'],
  ['deimos', 'og:Moon', 'Deimos', 6.2, 1.524, 1.26, -40, 0,
    'The smaller, outer Martian moon: a lump of rock about 12 km across.'],
  ['io', 'og:Moon', 'Io', 1821.6, 5.203, 1.77, -143, 0,
    'The most volcanically active body in the solar system, squeezed by Jupiter’s tides.'],
  ['europa', 'og:Moon', 'Europa', 1560.8, 5.203, 3.55, -160, 0,
    'An ice shell over a salty ocean — the strongest candidate for life beyond Earth.'],
  ['ganymede', 'og:Moon', 'Ganymede', 2634.1, 5.203, 7.15, -163, 0,
    'The largest moon in the solar system, bigger than Mercury, and the only one with its own magnetic field.'],
  ['callisto', 'og:Moon', 'Callisto', 2410.3, 5.203, 16.69, -139, 0,
    'The most heavily cratered object known; its surface has barely changed in four billion years.'],
  ['titan', 'og:Moon', 'Titan', 2574.7, 9.537, 15.95, -179, 0,
    'The only moon with a thick atmosphere, and the only place besides Earth with liquid on its surface.'],
  ['enceladus', 'og:Moon', 'Enceladus', 252.1, 9.537, 1.37, -198, 0,
    'A small icy moon venting plumes of water vapour from a subsurface ocean.'],
  ['mimas', 'og:Moon', 'Mimas', 198.2, 9.537, 0.94, -209, 0,
    'Small, icy, and dominated by the crater Herschel — it looks like the Death Star.'],
  ['triton', 'og:Moon', 'Triton', 1353.4, 30.07, 5.88, -235, 0,
    'Neptune’s largest moon, orbiting backwards — almost certainly a captured Kuiper Belt object.'],
  ['charon', 'og:Moon', 'Charon', 606, 39.48, 6.39, -220, 0,
    'Half the diameter of Pluto; the two are tidally locked and sometimes called a double dwarf planet.'],
];

type MissionRow = [
  id: string,
  type: string,
  label: string,
  launchYear: number,
  status: string,
  endYear: number,
  agency: string,
  description: string,
];

const MISSION_ROWS: MissionRow[] = [
  ['voyager1', 'og:Flyby', 'Voyager 1', 1977, 'active', 0, 'nasa',
    'Flew past Jupiter and Saturn, then kept going. Now in interstellar space, the most distant human object.'],
  ['voyager2', 'og:Flyby', 'Voyager 2', 1977, 'active', 0, 'nasa',
    'The only spacecraft to visit all four giant planets, using a planetary alignment that happens every 176 years.'],
  ['cassini', 'og:Orbiter', 'Cassini', 1997, 'completed', 2017, 'nasa',
    'Thirteen years at Saturn, ending with a deliberate plunge into the atmosphere.'],
  ['huygens', 'og:Lander', 'Huygens', 1997, 'completed', 2005, 'esa',
    'Rode to Saturn on Cassini and parachuted onto Titan — the most distant landing ever made.'],
  ['galileo', 'og:Orbiter', 'Galileo', 1989, 'completed', 2003, 'nasa',
    'First orbiter at Jupiter; dropped a probe into the atmosphere and found evidence for Europa’s ocean.'],
  ['juno', 'og:Orbiter', 'Juno', 2011, 'active', 0, 'nasa',
    'A polar orbiter measuring Jupiter’s interior, magnetic field and aurorae.'],
  ['new-horizons', 'og:Flyby', 'New Horizons', 2006, 'active', 0, 'nasa',
    'Fastest launch ever; flew past Pluto in 2015 and a Kuiper Belt object in 2019.'],
  ['curiosity', 'og:Rover', 'Curiosity', 2011, 'active', 0, 'nasa',
    'A car-sized rover in Gale Crater, still climbing Mount Sharp after a decade.'],
  ['perseverance', 'og:Rover', 'Perseverance', 2020, 'active', 0, 'nasa',
    'Caching samples in Jezero Crater for a future return mission, and flying the first helicopter on another world.'],
  ['apollo11', 'og:Lander', 'Apollo 11', 1969, 'completed', 1969, 'nasa',
    'The first crewed landing on the Moon, in the Sea of Tranquility.'],
  ['artemis1', 'og:Orbiter', 'Artemis I', 2022, 'completed', 2022, 'nasa',
    'An uncrewed test flight around the Moon, the first launch of the Space Launch System.'],
  ['pioneer10', 'og:Flyby', 'Pioneer 10', 1972, 'lost', 2003, 'nasa',
    'The first spacecraft to cross the asteroid belt and the first to fly past Jupiter.'],
  ['mariner4', 'og:Flyby', 'Mariner 4', 1964, 'completed', 1967, 'nasa',
    'Returned the first close-up photographs of Mars: a cratered, apparently dead surface.'],
  ['dawn', 'og:Orbiter', 'Dawn', 2007, 'completed', 2018, 'nasa',
    'First mission to orbit two different bodies, Vesta and then Ceres, using ion propulsion.'],
  ['parker', 'og:Orbiter', 'Parker Solar Probe', 2018, 'active', 0, 'nasa',
    'Flies through the Sun’s corona closer than any spacecraft, behind a carbon heat shield.'],
  ['chandrayaan2', 'og:Orbiter', 'Chandrayaan-2', 2019, 'active', 0, 'isro',
    'An Indian lunar orbiter still mapping the Moon after its lander was lost on descent.'],
];

const AGENCY_ROWS: Array<[id: string, label: string, country: string, description: string]> = [
  ['nasa', 'NASA', 'United States', 'Runs most of the deep-space missions in this graph.'],
  ['esa', 'ESA', 'Europe', 'Built Huygens and contributes instruments to many NASA missions.'],
  ['isro', 'ISRO', 'India', 'Runs the Chandrayaan lunar programme on a fraction of the budget.'],
];

const PROGRAM_ROWS: Array<[id: string, label: string, note: string, description: string]> = [
  ['apollo', 'Apollo', '1961-1972', 'Six crewed landings on the Moon.'],
  ['voyager', 'Voyager', '1977-', 'Two flyby spacecraft, now both in interstellar space.'],
  ['artemis', 'Artemis', '2017-', 'The current programme to return people to the Moon.'],
  ['mars-exploration', 'Mars Exploration', '1996-', 'The line of orbiters, landers and rovers sent to Mars.'],
];

const DISCOVERY_ROWS: Array<[id: string, label: string, year: number, body: string, mission: string, description: string]> = [
  ['disc-europa-ocean', 'Ocean beneath Europa’s ice', 1996, 'europa', 'galileo',
    'Galileo’s magnetometer detected an induced magnetic field, implying a salty global ocean under the ice.'],
  ['disc-jupiter-rings', 'A faint ring system around Jupiter', 1979, 'jupiter', 'voyager1',
    'Voyager 1 spotted a thin dust ring while looking back at the planet during its 1979 flyby.'],
  ['disc-titan-atmosphere', 'Thick nitrogen atmosphere on Titan', 1944, 'titan', '',
    'First detected spectroscopically from Earth; confirmed and sampled by Huygens in 2005.'],
  ['disc-uranus-rings', 'Rings around Uranus', 1977, 'uranus', 'voyager2',
    'Found by stellar occultation from Earth in 1977, then photographed by Voyager 2 in 1986.'],
  ['disc-enceladus-plumes', 'Water plumes at Enceladus', 2005, 'enceladus', 'cassini',
    'Cassini flew through jets of water vapour and ice grains erupting from the south pole.'],
  ['disc-pluto-heart', 'The heart-shaped plain on Pluto', 2015, 'pluto', 'new-horizons',
    'Sputnik Planitia, a vast nitrogen ice glacier, seen for the first time during the 2015 flyby.'],
  ['disc-mars-water', 'Liquid water once flowed on Mars', 2012, 'mars', 'curiosity',
    'Rover data confirmed clay minerals and river deposits formed in long-lived surface water.'],
];

const BODY_NODES: GraphNode[] = BODY_ROWS.map(
  ([id, type, label, radiusKm, distanceAu, periodDays, tempC, moons, description]) => ({
    id,
    type,
    label,
    description,
    props: {
      name: label,
      radiusKm,
      distanceAu,
      orbitalPeriodDays: periodDays,
      meanTempC: tempC,
      moonCount: moons,
      type: type.replace('og:', '').toLowerCase(),
    },
  }),
);

const MISSION_NODES: GraphNode[] = MISSION_ROWS.map(
  ([id, type, label, launchYear, status, endYear, , description]) => ({
    id,
    type,
    label,
    description,
    props: {
      name: label,
      launchYear,
      status,
      ...(endYear ? { endYear } : {}),
      type: type.replace('og:', '').toLowerCase(),
    },
  }),
);

const AGENCY_NODES: GraphNode[] = AGENCY_ROWS.map(([id, label, country, description]) => ({
  id,
  type: 'og:Agency',
  label,
  description,
  props: { name: label, country },
}));

const PROGRAM_NODES: GraphNode[] = PROGRAM_ROWS.map(([id, label, note, description]) => ({
  id,
  type: 'og:Program',
  label,
  description,
  props: { name: label, note },
}));

const DISCOVERY_NODES: GraphNode[] = DISCOVERY_ROWS.map(
  ([id, label, year, , , description]) => ({
    id,
    type: 'og:Discovery',
    label,
    description,
    props: { name: label, year },
  }),
);

const edge = (from: string, rel: string, to: string): GraphEdge => ({ from, rel, to });

const MOON_PARENT: Record<string, string> = {
  luna: 'earth',
  phobos: 'mars',
  deimos: 'mars',
  io: 'jupiter',
  europa: 'jupiter',
  ganymede: 'jupiter',
  callisto: 'jupiter',
  titan: 'saturn',
  enceladus: 'saturn',
  mimas: 'saturn',
  triton: 'neptune',
  charon: 'pluto',
};

/** mission -> bodies it reached */
const MISSION_TARGETS: Record<string, string[]> = {
  voyager1: ['jupiter', 'saturn', 'titan'],
  voyager2: ['jupiter', 'saturn', 'uranus', 'neptune', 'triton'],
  cassini: ['saturn', 'titan', 'enceladus', 'mimas'],
  huygens: ['titan'],
  galileo: ['jupiter', 'io', 'europa', 'ganymede', 'callisto'],
  juno: ['jupiter', 'ganymede', 'io'],
  'new-horizons': ['jupiter', 'pluto', 'charon'],
  curiosity: ['mars'],
  perseverance: ['mars'],
  apollo11: ['luna'],
  artemis1: ['luna'],
  pioneer10: ['jupiter'],
  mariner4: ['mars'],
  dawn: ['ceres'],
  parker: ['sun'],
  chandrayaan2: ['luna'],
};

const MISSION_PROGRAM: Record<string, string> = {
  apollo11: 'apollo',
  voyager1: 'voyager',
  voyager2: 'voyager',
  artemis1: 'artemis',
  curiosity: 'mars-exploration',
  perseverance: 'mars-exploration',
};

export const ORBIT_EDGES: GraphEdge[] = [
  // orbits
  ...['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'ceres', 'eris'].map(
    (planet) => edge(planet, 'og:orbits', 'sun'),
  ),
  ...Object.entries(MOON_PARENT).map(([moon, parent]) => edge(moon, 'og:orbits', parent)),

  // missions
  ...Object.entries(MISSION_TARGETS).flatMap(([mission, bodies]) =>
    bodies.map((body) => edge(mission, 'og:visited', body)),
  ),
  ...MISSION_ROWS.map(([id, , , , , , agency]) => edge(id, 'og:operatedBy', agency)),
  ...Object.entries(MISSION_PROGRAM).map(([mission, program]) => edge(mission, 'og:partOf', program)),
  edge('cassini', 'og:carried', 'huygens'),

  // discoveries
  ...DISCOVERY_ROWS.map(([id, , , body]) => edge(id, 'og:aboutBody', body)),
  ...DISCOVERY_ROWS.filter(([, , , , mission]) => mission).map(([id, , , , mission]) =>
    edge(mission, 'og:madeDiscovery', id),
  ),
];

export const ORBIT_NODES: GraphNode[] = [
  ...BODY_NODES,
  ...MISSION_NODES,
  ...AGENCY_NODES,
  ...PROGRAM_NODES,
  ...DISCOVERY_NODES,
];
