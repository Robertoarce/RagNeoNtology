# Architecture

## Shape of the system

```
                    ┌──────────────────────────────────────────────┐
                    │  React client (Vite)                         │
                    │  Overview · Explorer · Console · Ontology    │
                    │  Exposure · Documents                        │
                    └───────────────┬──────────────────────────────┘
                                    │ JSON over /api
                    ┌───────────────▼──────────────────────────────┐
                    │  Fastify API                                 │
                    │  routes → GraphRAG pipeline → GraphStore     │
                    └───────────────┬──────────────────────────────┘
                                    │
              ┌─────────────────────┴─────────────────────┐
              │                                           │
   ┌──────────▼───────────┐                  ┌────────────▼─────────────┐
   │ Neo4jStore           │                  │ MemoryStore              │
   │ bolt · Cypher        │                  │ in-process maps + BM25   │
   │ vector + full-text   │                  │ same dataset, same rank  │
   └──────────┬───────────┘                  └──────────────────────────┘
              │
   ┌──────────▼─────────────────────────────────────────┐
   │ Neo4j 5.26                                         │
   │ :Entity / :Chunk / :OntologyClass / :OntologyProperty
   │ chunkEmbeddings (vector) · entityFulltext · chunkFulltext
   └────────────────────────────────────────────────────┘
```

## Packages

| Package | Responsibility | Depends on |
|---|---|---|
| `@supplygraph/ontology` | Class hierarchy, object/datatype properties, OWL + SHACL generation, shared types | — |
| `@supplygraph/core` | Dataset, graph assembly and validation, stores, embeddings, retrieval, answering, analytics, seeding | ontology |
| `@supplygraph/api` | HTTP routes, static hosting of the built client | core, ontology |
| `@supplygraph/web` | UI, graph rendering, trace inspection | ontology (types only) |

## Data flow at seed time

```
packages/core/src/data/*.ts   ──► buildDataset()
corpus.json                   ──┘        │
                                         ├─ ontology validation (domain, range, required props)
                                         ├─ derive sg:incorporates (BOM explosion)
                                         ├─ build alias index from labels / names / SKUs
                                         ├─ link mentions: chunk → entity
                                         └─ embed chunks (384-d)
                                                │
                                    prepareCorpus() ──► Neo4jStore.applySeed()
                                                          ├─ constraints
                                                          ├─ vector + full-text indexes
                                                          ├─ nodes by label chain
                                                          ├─ relationships by type
                                                          ├─ chunk payload + embeddings
                                                          ├─ MENTIONS edges
                                                          └─ ontology as graph data
```

Two details are worth knowing:

- **Label chains.** A `sg:StrategicSupplier` node is written with the labels `Entity:Party:Organization:Supplier:StrategicSupplier:Node`. That is what makes `MATCH (n:Supplier)`, `MATCH (n:Item)` and `MATCH (n:Entity)` all work without a type property filter.
- **Validation is a load gate.** `buildDataset()` returns issues; any `error` severity aborts the seed with the offending subject named. Domain and range violations are errors, duplicate edges are warnings.

## Retrieval pipeline

`packages/core/src/rag/retrieve.ts`

1. **Entity linking.**
   `getAliasIndex()` builds a cached table of every alias (full label, `name`, SKU, plus distinctive tokens of human-authored labels). `findMentions()` scans the question. In parallel, `store.searchEntities()` runs the full-text index and a containment sweep. Results merge with route provenance (`alias` / `fulltext` / `chunk-mention`).

2. **Chunk retrieval.**
   Dense (`vectorChunks`, 24), lexical (`fulltextChunks`, 32) and adjacency (`chunksMentioning`, 10) run concurrently. Their union is fetched once and re-ranked by an IDF-weighted term-coverage pass — this is what makes a specific clause beat a general paragraph that happens to share vocabulary. `scoreFuse` combines the four ranked lists.

3. **Callback.**
   Entities named inside the top five passages are added as seeds with a lower weight, so a document can pull in a graph entity the question never named.

4. **Expansion.**
   `store.neighbors(seedIds, { depth: 2 })` performs breadth-first expansion. The Neo4j implementation recovers relationship direction from `startNode` so arrows stay truthful while the frontier stays correct.

5. **Fact selection.**
   BFS distance from the seeds is recorded for every node. Edges are scored as
   `(2 − min(distance,2)) × 2 + traversalWeight + seedBonus` and capped at 48 facts.

The result carries `timings`, `stats`, `grounded`, `distances` and the subgraph, all of which the console renders.

## Answering

`packages/core/src/rag/answer.ts`

- **LLM path** — a system prompt with a citation-only contract (`[F#]` for facts, `[D#]` for excerpts), 110–200 words, refuses when the evidence is missing.
- **Extractive path** — deterministic composition: top prose-friendly facts, reach (products, customers, materials), risks within two hops, then one or two sentences from the three best passages. Same citation identity as the LLM path, so the UI is identical either way.
- **Evidence gate** — `retrieval.grounded` is false when no entity matched above threshold and no passage contains the question's distinctive terms. Both paths return an explicit "no evidence" answer instead of a plausible-sounding one.

## Subgraph shapes

| Endpoint | Depth | Classes |
|---|---|---|
| `/api/neighbors` | ≤3 | all but documents and chunks |
| `/api/impact` | 3 | suppliers, items, products, customers, risks, facilities |
| `/api/graph?layer=` | 1 (selection) | the layer's declared classes, isolated nodes dropped |
| `/api/graph?q=` | 2 | centred on the search hits |

## Front end

- `components/GraphView.tsx` wraps Cytoscape with the fcose / dagre / concentric layouts, ontology-derived shapes and colours, selection and path highlighting, PNG export, and a resize-aware fit that survives first paint.
- `pages/Console.tsx` renders the answer with a constrained Markdown subset and turns every `[F#]` / `[D#]` into a button that jumps to the matching evidence card.
- State is local React plus a small `useAsync` hook; no global store is needed.

## Extension points

- **Add a class or property** — edit `packages/ontology/src/{classes,properties}.ts`. The tree, the graph, the loader, the validation, the OWL and the SHACL all follow.
- **Add data** — add nodes and edges to `packages/core/src/data/`; validation will tell you if an edge is illegal.
- **Add documents** — add to `corpus.json` with an `entities` list; mentions are extracted from the text.
- **Swap the model** — `OPENAI_BASE_URL` + `OPENAI_API_KEY` point at any OpenAI-compatible endpoint, including a local Ollama.
- **Add a store** — implement `GraphStore` (15 methods) and the rest of the system is unchanged.
