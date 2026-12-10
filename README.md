# One engine, three ontologies

**Ontology-grounded GraphRAG over Neo4j — a supply chain, a kitchen and the solar system, each with its own graph, palette and vocabulary.**

Most RAG demos retrieve text. This one retrieves *structure*: a formal OWL ontology decides what may exist and what may connect to what, Neo4j stores the instances, and the retriever walks that graph to ground every answer in a fact or a quoted passage.

Three complete domains ship side by side, behind one URL with a switcher. They share the engine and nothing else — separate processes, separate graphs, separate ontologies.

**Every domain declares at least five classes** — 50 (supply), 24 (baking) and 16 (orbit) — and every graph layer exposes at least five. Both constraints are asserted in the test suite, so a new domain cannot ship thin.

| | **BakeGraph** | **SupplyGraph** | **OrbitGraph** |
|---|---|---|---|
| Domain | home baking | supply chain | solar system |
| Classes | 24 | 50 | 16 |
| Instances | 67 · 275 rels · 50 passages | 146 · 400 rels · 56 passages | 54 · 199 rels · 40 passages |
| Store | Neo4j | Neo4j | in-process |
| Accent | amber | acid green | blue |
| Asked | *Which bakes are safe for Nina?* | *If MagTech stops, what is exposed?* | *Which missions have visited Jupiter?* |
| Traversed | ingredient → allergen → recipe → guest | supplier → material → product → customer | body → mission → agency → discovery |

![BakeGraph overview](docs/media-baking/01-overview.png)

---

## Quickstart

Requirements: **Node 20+**, **pnpm 9+**, **Docker** (only for two of the three domains).

```bash
pnpm neo4j:up        # Neo4j for baking (7688) and supply (7687)
pnpm install
pnpm seed            # baking  → bolt://localhost:7688
pnpm seed:supply     # supply  → bolt://localhost:7687
pnpm build
pnpm start           # gateway on http://localhost:8787
```

`pnpm start` launches the gateway, which starts the three domain servers as child processes and serves the client. Open **http://localhost:8787** and use the **“You are using”** button in the sidebar to switch domain.

- **BakeGraph** — port 8791, Neo4j, amber
- **SupplyGraph** — port 8792, Neo4j, acid green
- **OrbitGraph** — port 8793, in-process store, blue (no database needed)

Deep links work too: `/?domain=orbit`, `/graph?domain=supply`, `/analytics?domain=baking`.

Without Docker the two Neo4j domains fall back to the in-process store automatically (`GRAPH_BACKEND=auto`), so the whole app runs with `pnpm start` alone.

---

## How isolation works

The browser talks to one origin. The gateway reads a `sg-domain` cookie and proxies `/api/*` to exactly one backend:

```
                    ┌──────────────────────────────┐
   browser ────────►│ gateway :8787                │
                    │  /api/gateway/domains        │
                    │  /switch/:id  → cookie       │
                    │  /api/*       → one backend  │
                    └───┬──────────┬──────────┬────┘
                        │          │          │
                  :8791 ▼    :8792 ▼    :8793 ▼
              ┌─────────┐ ┌─────────┐ ┌─────────┐
              │ baking  │ │ supply  │ │  orbit  │
              │ Neo4j   │ │ Neo4j   │ │ memory  │
              │ 7688    │ │ 7687    │ │ —       │
              └─────────┘ └─────────┘ └─────────┘
```

- **Separate process per domain.** They share no memory and no ontology instance.
- **A switch is a full page load** (`/switch/orbit` → cookie → redirect). Nothing from the previous domain survives in the client.
- **A request goes to one backend only.** There is no merged response anywhere in the system.
- **The switcher reports the backend** (`neo4j` or `memory`) and the node count for each domain, so you always know what you are looking at.

The palette follows the domain: `<html data-domain="...">` swaps a handful of CSS variables, and every surface — sidebar, buttons, chips, graph glow — reads them. No component knows about colours.

---

## What the three demos look like

**Kitchen.** Nina is allergic to tree nuts, Tom avoids dairy. Ask *“Which bakes are safe for Nina?”* and the answer walks person → allergen → ingredient → recipe, then cites the allergy briefing.

![Kitchen console](docs/media-baking/03-ask.png)

**Solar system.** Ask *“Which missions have visited Jupiter?”* and the graph returns Voyager 1, Voyager 2, Juno, the ring discovery and Io’s orbit — then quotes the Voyager timeline.

![Orbit console](docs/media-orbit/03-ask.png)

**Supply chain.** Supplier exposure through the BOM to products, customers and revenue.

![Supply console](docs/media/03-ask.png)

---

## How a question is answered

| # | Stage | What happens |
|---|-------|--------------|
| 1 | **Link entities** | The question is matched against an alias table of every entity, then the entity full-text index. `"buttermilk"` → `ing-buttermilk`, `"Jupiter"` → `jupiter`. |
| 2 | **Retrieve passages** | BM25, dense similarity and entity adjacency run concurrently; IDF term coverage and weighted score fusion pick the top passages. |
| 3 | **Walk the graph** | Seeds expand two hops along relationships the ontology declares traversable. Domain and range were checked at load time, so a traversal cannot produce a type-invalid fact. |
| 4 | **Assemble context** | Facts ranked by the question’s focus entity, then hop distance, then ontology traversal weight. Everything becomes a numbered citation — `[F1…Fn]`, `[D1…Dn]`. |
| 5 | **Answer** | An LLM with a citation-only contract, or a deterministic composer when no key is set. Same citations either way. |

An explicit **evidence gate** refuses when neither the graph nor the corpus matches: it needs an alias hit, a strong full-text entity score, or at least two query terms in one passage. One incidental shared word is not evidence.

### Why the ontology is load-bearing

- **Domain and range are validated at seed time.** An illegal edge fails the load and names the triple.
- **`traversal` weights** tell the expander how much a relation is worth following (`og:visited` 1.0, `og:cuisineOf` 0.4).
- **The ontology is also data**: `:OntologyClass`, `:OntologyProperty`, `:SUBCLASS_OF`, `:DOMAIN`, `:RANGE` live in the same database.
- **Swapping the ontology is one env var.** `DOMAIN=baking|supply|orbit` selects classes, dataset, layers, vocabulary, accent and default port. Nothing in the retrieval code is domain-aware.

---

## The three ontologies

- **BakeGraph** — recipes, ingredients, techniques, equipment, allergens, occasions, people and shops. `substituteFor` chains; allergens propagate ingredient → recipe → guest. See [docs/BAKING.md](docs/BAKING.md).
- **SupplyGraph** — parties, items, engineering, procurement, production, logistics, risk and documents. `sg:incorporates` is a materialised multi-level BOM explosion. See [docs/ONTOLOGY.md](docs/ONTOLOGY.md).
- **OrbitGraph** — bodies, missions, agencies, programmes and discoveries. `og:orbits` and `og:visited` carry the whole story. See [docs/ORBIT.md](docs/ORBIT.md).

```bash
pnpm ontology:build
# packages/ontology/owl/{baking,supply,orbit}.ttl      (OWL)
# packages/ontology/owl/{baking,supply,orbit}.shacl.ttl (SHACL)
```

---

## Repository layout

```
apps/
  gateway/        One URL, three isolated domains (proxy + static + switcher)
  api/            Fastify domain server: routes, one ontology per process
  web/            React 19 + Vite + Cytoscape client, themed per domain
packages/
  ontology/       Three ontologies, OWL/SHACL generation, domain selection
  core/           Datasets, stores (Neo4j + in-process), GraphRAG pipeline, analytics
docker-compose.yml
```

`packages/core/src/store/types.ts` defines `GraphStore`; `Neo4jStore` and `MemoryStore` both implement it, so the pipeline contains no Cypher and everything is testable without a database.

---

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `DOMAIN` | `baking` | `baking`, `supply` or `orbit` — selects ontology, dataset, layers, vocabulary, port |
| `PORT` | `8787` | gateway; domain servers use 8791–8793 |
| `GRAPH_BACKEND` | `auto` | `auto` / `neo4j` / `memory` |
| `NEO4J_URI` | `bolt://localhost:7688` (baking) · `7687` (supply) | |
| `NEO4J_USER` / `NEO4J_PASSWORD` | `neo4j` / `supplygraph-dev` | match `docker-compose.yml` |
| `GATEWAY_NO_SPAWN` | unset | `1` to run domain servers yourself |
| `OPENAI_API_KEY` | unset | enables the LLM answer path |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | any OpenAI-compatible endpoint |
| `LLM_MODEL` | `gpt-4o-mini` | |

The default embedder is a deterministic **feature-hashing** embedder (384 dimensions, tokens + bigrams, signed hashing, L2-normalised) so the project runs offline and produces identical results everywhere. It captures lexical overlap, not deep semantics; the retriever compensates with BM25 and graph adjacency, and a real embedding model can be configured with one variable.

---

## Tests

```bash
pnpm test            # baking
pnpm test:supply     # supply
pnpm test:orbit      # orbit
pnpm typecheck       # strict TypeScript across six packages
```

The suite is domain-parameterised: dataset validation, alias linking, multi-hop expansion, cited retrieval and the evidence gate. It runs against the in-process store — no Docker.

---

## Limitations, stated plainly

- **All three datasets are synthetic** (OrbitGraph uses real solar-system facts; the mission set is a selection, not a catalogue).
- **The default embedder is lexical**; configure a model for semantic recall.
- **Entity linking is dictionary-based** — “the supplier” without a name will not link.
- **The extractive composer is a fallback**, not a writer.
- **One domain per process.** Switching is a reload, not an in-place swap.
- **No write path.** Graphs are generated by the seed scripts.

---

## License

MIT — see [LICENSE](LICENSE).
