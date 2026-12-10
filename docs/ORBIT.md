# OrbitGraph — the solar-system ontology

Namespace: `https://w3id.org/orbitgraph/ontology#` (prefix `og:`)
Version 1.0.0 · 16 classes · 12 object properties · 18 datatype properties
Source: `packages/ontology/src/orbit/{classes,properties}.ts`

## Why a third domain

Baking proved the engine was not supply-chain shaped. The solar system proves it a third time with a domain that has no process, no risk and no operations at all — only a catalogue of objects and the missions that visited them. The interesting question is not "what is at risk?" but **"who has been where?"**, and it is answered entirely by traversal.

## Classes

```
og:Thing
├── og:CelestialBody
│   ├── og:Star          the Sun
│   ├── og:Planet        eight
│   ├── og:DwarfPlanet   Pluto, Ceres, Eris
│   └── og:Moon          twelve, the ones a mission studied
├── og:Mission
│   ├── og:Flyby         Voyager, New Horizons, Pioneer, Mariner 4
│   ├── og:Orbiter       Cassini, Galileo, Juno, Dawn, Parker, Chandrayaan-2, Artemis I
│   ├── og:Lander        Huygens, Apollo 11
│   └── og:Rover         Curiosity, Perseverance
├── og:Agency            NASA, ESA, ISRO
├── og:Program           Apollo, Voyager, Artemis, Mars Exploration
├── og:Discovery         six, each attached to a body and a mission
└── og:Document ──► og:DocumentChunk
```

## Relations

| Property | Domain → Range | Traversal | Why it matters |
|---|---|---|---|
| `og:orbits` | Body → Body | 1.0 | moons orbit planets, planets orbit the Sun |
| `og:visited` | Mission → Body | 1.0 | flew past, orbited or landed on |
| `og:aboutBody` | Discovery → Body | 0.9 | where a finding belongs |
| `og:hosts` | Body → Moon | 0.9 | inverse of `og:orbits` |
| `og:madeDiscovery` | Mission → Discovery | 0.7 | credit |
| `og:operatedBy` | Mission → Agency | 0.6 | who ran it |
| `og:carried` | Mission → Mission | 0.5 | Huygens rode on Cassini |
| `og:partOf` | Mission → Program | 0.5 | Apollo, Voyager, Artemis |

## The dataset

24 bodies (the Sun, eight planets, three dwarf planets, twelve moons), 16 missions, 3 agencies, 4 programmes and 7 discoveries — 54 entities, 199 relationships, 10 documents, 40 passages.

Three modelling decisions:

1. **`og:visited` is the workhorse.** It is the only edge needed to answer "which missions went to Jupiter?", "what has been to the outer planets?" or "which bodies has ESA reached?" — everything else is presentation.
2. **Missions are classified, not tagged.** `Flyby`, `Orbiter`, `Lander` and `Rover` are subclasses, so a query can ask for orbiters specifically and the class hierarchy does the filtering.
3. **Discoveries attach to both a body and a mission.** That makes "what did Cassini find at Saturn?" a two-hop question and keeps credit explicit.

## Two-hop caution

A two-hop walk from Jupiter reaches Triton, because Voyager 2 visited both. The insight view therefore decides membership by the **direct** edge only: a mission counts for a body if `og:visited` points at that body, a moon counts if `og:orbits` does, and a discovery counts if `og:aboutBody` does. The rendered subgraph is then trimmed to that neighbourhood, so the drawing and the tables always agree.

## Questions it answers

- *Which missions have visited Jupiter?* → Voyager 1, Voyager 2, Galileo, Juno, New Horizons, Pioneer 10.
- *What did Cassini discover at Saturn?* → the Enceladus plumes, plus the Huygens landing.
- *Has anything landed on Titan?* → Huygens, 2005, the most distant landing ever.
- *Which missions are still active?* → eight of sixteen, from the `status` property.
- *Which spacecraft visited all four giant planets?* → Voyager 2, the only one.
- *Why is Europa considered the best place to look for life?* → Galileo's induced magnetic field and the ocean it implies.

## Mission coverage view

`packages/core/src/analytics-orbit.ts`:

| Function | Traversal | Output |
|---|---|---|
| `orbitOverview` | missions → bodies, agencies | the catalogue with mission / moon / discovery counts, plus agency reach |
| `orbitBody` | body ← missions → agencies, body ← discoveries | missions that reached it, moons, discoveries, orbital context |

The page defaults to the most-visited body, which is Jupiter with six missions.
