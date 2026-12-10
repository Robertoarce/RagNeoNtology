# One engine, two ontologies

**Ontology-grounded GraphRAG over Neo4j — shown twice: a home kitchen and a supply chain.**

Most RAG demos retrieve text. This one retrieves *structure*: a formal OWL ontology decides what may exist and what may connect to what, Neo4j stores the instances, and the retriever walks that graph to ground every answer in a fact or a quoted passage.

To prove the engine is not shaped around one domain, the repository ships **two complete, independently seeded ontologies**:

| | **BakeGraph** — home baking | **SupplyGraph** — supply chain |
|---|---|---|
| Classes | 24 (recipes, ingredients, techniques, allergens, people) | 50 (suppliers, items, orders, plants, risks) |
| Instances | 67 · 275 relationships · 50 passages | 146 · 400 relationships · 56 passages |
| The question | *"Which bakes are safe for Nina, who cannot have nuts?"* | *"If MagTech stops shipping, which products and customers are exposed?"* |
| The traversal | ingredient → allergen → recipe → occasion → person | supplier → material → product → customer → revenue |

Same store contract, same retrieval pipeline, same UI. Only the ontology, the data and the vocabulary change.

![BakeGraph overview](docs/media-baking/01-overview.png)

---

## Quickstart (baking — the default)

Requirements: **Node 20+**, **pnpm 9+**, **Docker**.

```bash
pnpm neo4j:up        # Neo4j for both domains (7474/7687 and 7475/7688)
pnpm install
pnpm seed            # load the baking ontology, graph, corpus and embeddings
pnpm build
pnpm start           # http://localhost:8787
```

The supply-chain domain runs alongside it:

```bash
pnpm seed:supply     # seeds the supply graph on bolt://localhost:7687
pnpm start:supply    # http://localhost:8788
```

Both servers can run at once because each domain owns its own database. Development mode:

```bash
pnpm dev             # API on :8787 + Vite client on :5173
GRAPH_BACKEND=memory pnpm dev   # no Docker at all: in-process store
```

---

## What the demo looks like

**The kitchen.** Marta bakes in a small flat. The graph knows eleven recipes, 23 ingredients, ten techniques, six pieces of equipment, four allergens, three shops and the three people she cooks for. Nina is severely allergic to tree nuts; Tom avoids dairy.

Ask *"Which bakes are safe for Nina?"* and the answer is not a text match: it walks person → allergen → ingredient → recipe, and cites the allergy briefing that says so.

![RAG console](docs/media-baking/03-ask.png)

**The kitchen impact view.** Pick an ingredient and see what it reaches: recipes, servings, occasions, people, allergens, and which swaps exist.

![Insights](docs/media-baking/05-insights.png)

The substitution table is pure graph: *plain flour ← ground almonds* is flagged as **adds tree nuts**, which is exactly the trap the substitution guide warns about. Shopping lists aggregate `usesIngredient` quantities for the recipes an occasion actually serves, minus what is already in the pantry.

**The supply chain.** The original domain is still there — suppliers, BOM exposure, purchase orders, quality holds and an open rare-earth risk, with revenue-at-risk analytics.

| | |
|---|---|
| ![Supply overview](docs/media/01-overview.png) | ![Supply graph](docs/media/02-graph.png) |
| ![Supply exposure](docs/media/05-analytics.png) | ![Supply documents](docs/media/06-documents.png) |

---

## How a question is answered

Five stages, each timed and visible in the console:

| # | Stage | What happens |
|---|-------|--------------|
| 1 | **Link entities** | The question is matched against an alias table of every entity, then the entity full-text index. `"buttermilk"` → `ing-buttermilk`, `"MagTech"` → `sup-magtech`. |
| 2 | **Retrieve passages** | BM25, dense similarity and entity adjacency run concurrently; a rare-term IDF coverage pass and weighted score fusion decide the top passages. |
| 3 | **Walk the graph** | Seeds expand two hops along relationships the ontology declares traversable, skipping documents. Domain and range were checked at load time, so a traversal cannot produce a type-invalid fact. |
| 4 | **Assemble context** | Facts ranked by hop distance and ontology traversal weight; passages by fusion score. Everything becomes a numbered citation — `[F1…Fn]`, `[D1…Dn]`. |
| 5 | **Answer** | An LLM with a citation-only contract, or a deterministic composer when no key is set. Same citations either way. |

There is an explicit **evidence gate**: if neither the graph nor the corpus matches the question, the system says so instead of inventing an answer.

### Why the ontology is load-bearing

- **Domain and range are validated at seed time.** An edge from a Person to a Recipe via `usesIngredient` fails the load and names the offending triple.
- **`traversal` weights** on every object property tell the expander how much a relation is worth following (`bk:usesIngredient` 1.0, `bk:boughtAt` 0.5, `bk:cuisineOf` 0.4).
- **The ontology is also data.** `:OntologyClass`, `:OntologyProperty`, `:SUBCLASS_OF`, `:DOMAIN`, `:RANGE` live in the same database, so the schema is queryable.
- **Swapping the ontology is a build-time choice.** `DOMAIN=baking|supply` selects the classes, the dataset, the layers, the vocabulary and the default Neo4j port. Nothing in the retrieval code is domain-aware.

---

## The two ontologies

### BakeGraph (baking)

```
bk:Thing
├── bk:Food
│   ├── bk:Ingredient ──► Dairy, DryIngredient, Leavener, Sweetener, Fat, Flavour, Produce
│   └── bk:Recipe ──────► Cake, Bread, Pastry, Biscuit
├── bk:Technique          creaming, lamination, proofing, blind baking, tempering…
├── bk:Equipment          oven, stand mixer, proving basket, thermometer…
├── bk:Allergen           gluten, dairy, egg, tree nuts
├── bk:Cuisine · bk:Occasion · bk:Person · bk:Shop
└── bk:Document ──► bk:DocumentChunk
```

The relations that make it useful: `usesIngredient` (recipe → ingredient, with a quantity), `containsAllergen`, `substituteFor`, `requiresTechnique`, `precedes` (technique ordering), `servesAt`, `attendedBy`, `allergicTo`, `boughtAt`.

### SupplyGraph (supply chain)

50 classes across parties, items, engineering, procurement, production, logistics, risk and documents. `sg:incorporates` is a materialised multi-level BOM explosion, so "what does this supplier's component end up in?" is one hop. See [docs/ONTOLOGY.md](docs/ONTOLOGY.md).

Both ontologies are generated from TypeScript into OWL Turtle and SHACL:

```bash
pnpm ontology:build
# packages/ontology/owl/baking.ttl       packages/ontology/owl/baking.shacl.ttl
# packages/ontology/owl/supply.ttl       packages/ontology/owl/supply.shacl.ttl
```

---

## Repository layout

```
apps/
  api/            Fastify: HTTP routes, static hosting, domain config
  web/            React 19 + Vite + Cytoscape client
packages/
  ontology/       Both ontologies, OWL/SHACL generation, domain selection
  core/           Datasets, stores (Neo4j + in-process), GraphRAG pipeline, analytics
docker-compose.yml
```

The `GraphStore` interface (`packages/core/src/store/types.ts`) is implemented twice — `Neo4jStore` and `MemoryStore` — so the retrieval pipeline contains no Cypher and the whole system is testable without a database.

```
packages/core/src/
  data/            supply dataset + corpus
  data-baking/     baking dataset + corpus
  domains.ts       the two domain definitions: data, layers, vocabulary
  graph/           assembly, validation, id/label mapping
  rag/             embeddings, retrieval, answering, runtime
  store/           neo4j, memory, text utilities
  analytics*.ts    domain-specific reach analysis
```

---

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `DOMAIN` | `baking` | `baking` or `supply`; selects ontology, dataset and default port |
| `PORT` | `8787` | API + web |
| `GRAPH_BACKEND` | `auto` | `auto` / `neo4j` / `memory` |
| `NEO4J_URI` | `bolt://localhost:7688` (baking) · `7687` (supply) | |
| `NEO4J_USER` / `NEO4J_PASSWORD` | `neo4j` / `supplygraph-dev` | match `docker-compose.yml` |
| `OPENAI_API_KEY` | unset | enables the LLM answer path |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | any OpenAI-compatible endpoint |
| `LLM_MODEL` | `gpt-4o-mini` | |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | only with an API key |
| `EMBEDDING_DIMENSIONS` | `384` | dimensions of the local hashing embedder |

Changing the embedder changes the vector dimensions — re-run `pnpm seed` and the loader recreates the index.

### On the default embedder

Without an API key, passages are embedded with a deterministic **feature-hashing** embedder (384 dimensions, tokens + bigrams, signed hashing, L2-normalised). It captures lexical overlap, not deep semantics. That is deliberate: the project runs offline and produces identical results on every machine. The retriever compensates by fusing it with BM25 and graph adjacency.

---

## Tests

```bash
pnpm test            # baking domain  — 6 tests
pnpm test:supply     # supply domain  — the same 6 tests
pnpm typecheck       # strict TypeScript across five packages
```

The suite is domain-parameterised: dataset validation, alias linking, multi-hop expansion, cited retrieval, and the evidence gate. It runs against the in-process store, so no Docker is required.

---

## Limitations, stated plainly

- **Both datasets are synthetic**, though internally consistent and modelled closely on real practice.
- **The default embedder is lexical.** Dense recall is weak until a real embedding model is configured.
- **Entity linking is dictionary-based.** "The supplier" without a name will not link.
- **The extractive composer is a fallback.** It builds a structured briefing from facts and sentence selection; a model produces better prose.
- **One domain per process.** `DOMAIN` is read at startup; switching means restarting the server against the other database.
- **No write path.** Graphs are generated by the seed scripts, not edited through the UI.

---

## License

MIT — see [LICENSE](LICENSE).
