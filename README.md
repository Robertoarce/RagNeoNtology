# SupplyGraph — ontology-grounded GraphRAG for supply chain

**Ask questions about suppliers, BOM exposure, purchase orders and production risk — and get answers that are cited to a graph fact or a contract clause.**

This repository is a complete, runnable reference implementation of retrieval-augmented generation over **Neo4j** where the retrieval is driven by a formal **supply-chain ontology** (OWL), not just by vector similarity over text.

![Overview](docs/media/01-overview.png)

---

## Why ontology + graph + text

A plain vector RAG system over procurement documents can tell you *"the MagTech agreement requires a 12-week buffer"*. It cannot tell you **which finished goods that buffer protects, which customers buy them, and how much annual revenue is exposed** — because that answer lives in the structure of the bill of materials, not in any single paragraph.

SupplyGraph answers both kinds of question in one pass:

- the **ontology** declares what may exist (50 classes) and what may connect to what (53 object properties, with domain and range).
- the **knowledge graph** holds 162 entities and 400 relationships for a realistic industrial supply chain.
- the **document corpus** (16 contracts, alerts, SOPs, reports) provides narrative evidence.
- the **retriever** fuses lexical, dense and graph signals, then hands the answer a numbered citation for every claim.

Because domain and range are enforced when the graph is loaded, a traversal can never produce a type-invalid fact. The schema is load-bearing, not decorative.

---

## Quickstart

Requirements: **Node 20+**, **pnpm 9+**, **Docker**.

```bash
# 1. Neo4j 5.26 with APOC, vector + full-text indexes
pnpm neo4j:up

# 2. dependencies
pnpm install

# 3. load the ontology, the graph, the corpus and the embeddings
pnpm seed

# 4. build and serve the API + web client on one port
pnpm build
pnpm start
```

Open **http://localhost:8787**.

Neo4j Browser is at **http://localhost:7474** (`neo4j` / `supplygraph-dev`).

For development with hot reload:

```bash
pnpm neo4j:up && pnpm seed
pnpm dev        # API on :8787, Vite client on :5173 with /api proxy
```

### No Docker?

```bash
GRAPH_BACKEND=memory pnpm dev
```

The in-process store implements the same `GraphStore` contract as the Neo4j adapter — same dataset, same aliases, same ranking — so the UI and retrieval work without a database. It is meant for evaluation and tests, not production.

---

## The demo company

Everything is one coherent fictional manufacturer, **Helios Motion GmbH**, so the questions have real answers rather than disconnected examples:

- **3 products** (AX-100, AX-200, BX-500) built from **5 components** and **10 materials**
- **11 suppliers** across CN, JP, DE, ES, PL, SE, TW — three of them single-source
- **2 plants, 1 DC, 1 warehouse, 4 work centres**
- **10 purchase orders, 5 production orders, 5 quality records, 5 lots, 3 shipments, 5 inventory positions**
- **5 risk events**, including a rare-earth export-licence review that threatens the whole AX platform
- **16 documents / 56 passages** linked to the graph at passage level

Example: the AX-200 build is at risk for three independent reasons that only become visible when the graph and the documents are combined — a single-sourced gear set capacity ceiling, a porosity non-conformance on the die-cast housing, and a controller-PCB lot under quarantine.

---

## How a question is answered

![RAG console](docs/media/03-ask.png)

Five stages, each timed and shown in the UI:

| # | Stage | What happens | Implementation |
|---|-------|--------------|----------------|
| 1 | **Link entities** | The question is matched against an alias table of every supplier, item, order and risk, then against the entity full-text index. `"MagTech"` becomes `sup-magtech`. | alias index + `entityFulltext` |
| 2 | **Retrieve passages** | BM25, dense similarity and entity adjacency run concurrently; scores are fused with weights (lexical 1.15, coverage 0.7, dense 0.3, adjacency 0.2). A rare-term IDF coverage pass stops common words from dominating. | `chunkFulltext` + `chunkEmbeddings` (384-d cosine) |
| 3 | **Walk the graph** | Seed entities expand two hops along ontology-declared relationships, skipping documents and chunks. | `MATCH (a)-[r]-(b)` with type filtering |
| 4 | **Assemble context** | Facts are ranked by hop distance from the seeds and by their ontology traversal weight; passages by fusion score. Everything gets a stable reference — `[F1…Fn]`, `[D1…Dn]`. | ranking + dedup |
| 5 | **Answer** | An LLM receives a strict citation-only contract. With no API key, a deterministic composer builds the same structure from the facts and the best sentences of the retrieved passages. | chat completions / extractive |

If neither the graph nor the corpus contains evidence, the system says so instead of inventing an answer — there is an explicit evidence gate on both the entity match and the query-term coverage.

### Why the ontology matters in retrieval

`traversal` on every object property is a weight in `[0,1]` that tells the expander how much a relation is worth following. `sg:supplies` and `sg:affectsSupplier` are 1.0; `sg:issuedBy` is 0.2. Facts are then ranked by `(2 − hopDistance) × 2 + traversalWeight`, so the answer prefers evidence close to the question and structurally important.

The graph also stores the ontology itself (`:OntologyClass`, `:OntologyProperty`, `:SUBCLASS_OF`, `:DOMAIN`, `:RANGE`), so the schema is queryable in the same database as the data.

---

## Screenshots

| Graph explorer | Ontology |
|---|---|
| ![Graph](docs/media/02-graph.png) | ![Ontology](docs/media/04-ontology.png) |

| Exposure analysis | Document corpus |
|---|---|
| ![Exposure](docs/media/05-analytics.png) | ![Documents](docs/media/06-documents.png) |

---

## What the UI does

- **Overview** — the pipeline with a live trace of a real question (entities linked, passages, facts, timings), plus a preview of the supply network.
- **Graph explorer** — layer switching (supply, procurement, production, engineering, risk, logistics), class filters, search, ego-network focus, path finder between any two nodes, PNG export, and an inspector that shows the ontology class and every relationship of the selected node.
- **RAG console** — the answer beside its evidence: ranked passages with their lexical / dense / coverage / adjacency ranks, the linked entities and how each was found, the numbered graph facts, and the retrieval subgraph.
- **Ontology** — the class tree, the `rdfs:subClassOf` graph, and for each class its definition, required properties, outgoing and incoming relations with traversal weights, and attributes.
- **Exposure** — pick a supplier and see the products, customers and revenue it carries, the risks attached to the path, and the single-source / spend-concentration tables.
- **Documents** — the corpus with passage-level entity links, so you can see exactly what the retriever reads.

---

## The ontology

`packages/ontology/src/{classes,properties}.ts` is the single source of truth. It generates:

- [`packages/ontology/owl/supply-chain.ttl`](packages/ontology/owl/supply-chain.ttl) — OWL in Turtle
- [`packages/ontology/owl/supply-chain.shacl.ttl`](packages/ontology/owl/supply-chain.shacl.ttl) — SHACL shapes for required properties

```bash
pnpm ontology:build
```

The graph has four layers of modelling:

```
Parties        Supplier, StrategicSupplier, Customer, Carrier, Buyer, Planner, QualityEngineer
Items          Material (RawMaterial, Component, PackagingMaterial), Product (FinishedGood, SemiFinished)
Structure      BillOfMaterials, BOMLine, Routing, Operation, EngineeringChange
Transactions   Requisition, Rfq, SupplierQuote, SupplyAgreement, PurchaseOrder,
               PurchaseOrderLine, ProductionOrder, ProductionPlan, QualityInspection, NonConformance
Logistics      InventoryPosition, Shipment, Lot
Risk & docs    RiskEvent, Document, DocumentChunk
```

Three deliberate modelling decisions:

1. **`sg:incorporates` is materialised.** A multi-level BOM explosion (product → components → materials) is written as a derived edge at load time. It makes "what does this supplier's product end up in?" a one-hop question, and is marked `derived` so the UI draws it dashed.
2. **Any item can carry a BOM**, not just a finished good — that is how in-house stators and rotors get their own material structure.
3. **`sg:mentions` bridges text and graph.** A passage points at the entities it names; that edge is what lets a text hit pull the right subgraph in, and a graph hit surface the right document.

See [docs/ONTOLOGY.md](docs/ONTOLOGY.md) for the full model and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the internals.

---

## API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Backend, embedder, LLM mode, counts |
| `GET` | `/api/stats` | Counts by class and by relation |
| `GET` | `/api/ontology` | Classes and properties as JSON |
| `GET` | `/api/layers` | Graph layers and their classes |
| `GET` | `/api/graph?layer=supply&q=` | Layer subgraph or search-centred subgraph |
| `GET` | `/api/neighbors?ids=a,b&depth=2` | k-hop expansion |
| `GET` | `/api/node/:id` | Node plus typed relationships |
| `GET` | `/api/path?from=&to=` | Shortest path (≤6 hops) |
| `POST` | `/api/ask` | `{ question }` → answer + retrieval trace |
| `GET` | `/api/impact?id=` | Downstream exposure for a supplier |
| `GET` | `/api/exposure` | Single-source items and revenue at risk |
| `GET` | `/api/concentration` | Supplier spend and risk |
| `GET` | `/api/documents` | Corpus index |
| `GET` | `/api/documents/:id` | Document with passages and mentions |

---

## Configuration

Copy `.env.example` to `.env`.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `8787` | API + web |
| `GRAPH_BACKEND` | `auto` | `auto` / `neo4j` / `memory` |
| `NEO4J_URI` | `bolt://localhost:7687` | |
| `NEO4J_USER` / `NEO4J_PASSWORD` | `neo4j` / `supplygraph-dev` | match `docker-compose.yml` |
| `OPENAI_API_KEY` | unset | enables the LLM answer path |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | any OpenAI-compatible endpoint |
| `LLM_MODEL` | `gpt-4o-mini` | |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | only used when an API key is set |
| `EMBEDDING_DIMENSIONS` | `384` | dimensions of the local hashing embedder |

> Changing the embedder changes the vector dimensions. Re-run `pnpm seed`: the loader detects the dimension change, recreates the vector index, and re-embeds the corpus.

### On the default embedder

Without an API key, chunks are embedded with a deterministic **feature-hashing** embedder (384 dimensions, tokens + bigrams, signed hashing, L2-normalised). It captures lexical overlap, not deep semantics. It is used deliberately: the project must run offline and produce identical results on every machine. The retriever compensates by fusing it with BM25 and graph adjacency, and any OpenAI-compatible embedding endpoint can replace it in one environment variable.

---

## Repository layout

```
apps/
  api/            Fastify server: HTTP layer + static web hosting
  web/            React 19 + Vite + Cytoscape client
packages/
  ontology/       Classes, properties, OWL/SHACL generation
  core/           Dataset, stores (Neo4j + in-process), GraphRAG pipeline, analytics
docker-compose.yml
```

The `GraphStore` interface in `packages/core/src/store/types.ts` is implemented twice — `Neo4jStore` and `MemoryStore` — so the retrieval pipeline never contains Cypher and the whole system is testable without a database.

---

## Tests

```bash
pnpm test        # 8 tests: validation, BOM explosion, alias linking,
                 # multi-hop expansion, retrieval, evidence gate, exposure
pnpm typecheck   # strict TypeScript across all five packages
```

The tests run against the in-process store, so they need no Docker.

---

## Limitations, stated plainly

- **The dataset is synthetic.** It is internally consistent and modelled on real supply-chain practice, but no number is a real company's.
- **The default embedder is lexical.** Dense recall is weak until you configure a real embedding model; hybrid fusion hides most of it for this corpus.
- **Entity linking is dictionary-based.** It matches aliases, not coreference. A passage that says "the supplier" without naming it will not link.
- **The extractive composer is a fallback, not an answer engine.** It composes a structured briefing from facts and sentence selection. Configure a model for fluent prose.
- **Graph expansion is bounded** at four hops and 220 nodes. That is a deliberate latency guard, not a property of the model.
- **No write path.** The graph is generated by the seed script; there is no UI for editing entities.

---

## License

MIT — see [LICENSE](LICENSE).
