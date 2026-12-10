# The supply-chain ontology

> This document describes **SupplyGraph**, the supply-chain domain. For the second ontology shipped in this repository — recipes, ingredients and allergens — see [BAKING.md](BAKING.md).
Namespace: `https://w3id.org/supplygraph/ontology#` (prefix `sg:`)
Data namespace: `https://w3id.org/supplygraph/data/` (prefix `sgd:`)
Version: 1.0.0 · 50 classes (30 concrete) · 53 object properties · 38 datatype properties

Source of truth: `packages/ontology/src/classes.ts` and `properties.ts`.
Generated artefacts: `packages/ontology/owl/supply-chain.ttl` (OWL) and `owl/supply-chain.shacl.ttl` (SHACL), produced by `pnpm ontology:build`.

## Why this model

The vocabulary follows the objects that procurement and production teams actually use, rather than importing a whole enterprise ontology:

- **SCOR-style process objects** — requisition → RFQ → quote → agreement → purchase order → line.
- **ISA-95-style production objects** — production order, routing, operation, work centre.
- **GS1-style item identification** — SKU on every item, lot-based traceability for supplier batches.
- **A first-class risk and evidence layer** — `RiskEvent` attaches to suppliers, items and facilities; `Document` / `DocumentChunk` attach to anything.

## Class hierarchy

```
sg:Entity
├── sg:Party
│   ├── sg:Organization
│   │   ├── sg:Supplier
│   │   │   └── sg:StrategicSupplier
│   │   ├── sg:Customer
│   │   └── sg:Carrier
│   └── sg:Person
│       ├── sg:Buyer
│       ├── sg:Planner
│       └── sg:QualityEngineer
├── sg:Item
│   ├── sg:Material
│   │   ├── sg:RawMaterial
│   │   ├── sg:Component
│   │   └── sg:PackagingMaterial
│   └── sg:Product
│       ├── sg:FinishedGood
│       └── sg:SemiFinished
├── sg:Facility
│   ├── sg:Plant
│   ├── sg:DistributionCenter
│   └── sg:Warehouse
├── sg:WorkCenter
├── sg:Equipment
├── sg:EngineeringObject
│   ├── sg:BillOfMaterials
│   ├── sg:BOMLine
│   ├── sg:Routing
│   ├── sg:Operation
│   └── sg:EngineeringChange
├── sg:ProcurementObject
│   ├── sg:Requisition
│   ├── sg:Rfq
│   ├── sg:SupplierQuote
│   ├── sg:SupplyAgreement
│   ├── sg:PurchaseOrder
│   └── sg:PurchaseOrderLine
├── sg:ProductionObject
│   ├── sg:ProductionPlan
│   ├── sg:ProductionOrder
│   ├── sg:QualityInspection
│   └── sg:NonConformance
├── sg:LogisticsObject
│   ├── sg:InventoryPosition
│   ├── sg:Shipment
│   └── sg:Lot
├── sg:RiskEvent
├── sg:Document
└── sg:DocumentChunk
```

Abstract classes (`Entity`, `Party`, `Organization`, `Item`, `Material`, `Product`, `Facility`, `EngineeringObject`, `ProcurementObject`, `ProductionObject`, `LogisticsObject`) are never instantiated; validation rejects them.

## Relations that matter for retrieval

Each object property carries a `traversal` weight in `[0,1]`. It is the retrieval expander's opinion of how useful the relation is for grounding an answer — not a semantic strength.

| Property | Domain → Range | Traversal | Role |
|---|---|---|---|
| `sg:supplies` | Supplier → Item | 1.0 | the upstream edge |
| `sg:requiresItem` | BOMLine → Item | 1.0 | the structure edge |
| `sg:incorporates` | Item → Material | 0.8 | derived multi-level BOM explosion |
| `sg:soldTo` | Product → Customer | 0.9 | the downstream edge |
| `sg:affectsSupplier` / `affectsItem` | RiskEvent → … | 1.0 | risk attachment |
| `sg:mentions` | DocumentChunk → Entity | 1.0 | text ↔ graph bridge |
| `sg:governs` / `coversItem` | SupplyAgreement → … | 0.8 | contract scope |
| `sg:placedWith` / `ordersItem` | PO / PO line → … | 1.0 | buying |
| `sg:producesItem` / `consumesItem` | ProductionOrder → … | 1.0 / 0.9 | making |
| `sg:issuedBy` | PurchaseOrder → Buyer | 0.2 | metadata, rarely followed |
| `sg:basedAt` | Person → Facility | 0.2 | metadata |

`sg:incorporates` is the only derived relation. It is materialised by the loader from `hasBom → hasBomLine → requiresItem`, six levels deep, and is marked so the UI draws it dashed.

## Datatype properties

38 properties, each with a domain, an XSD range and a display hint for the inspector. Representative set:

| Property | Domain | Range | Unit |
|---|---|---|---|
| `sg:leadTimeDays` | Supplier | integer | days |
| `sg:onTimeDeliveryPct` | Supplier | decimal | % |
| `sg:riskScore` | Supplier | decimal | 0–100 |
| `sg:criticality` | Item | string | high / medium / low |
| `sg:singleSource` | Item | boolean | — |
| `sg:quantity` | Entity | decimal | unit-dependent |
| `sg:coverageDays` | InventoryPosition | decimal | days |
| `sg:severity` | RiskEvent | string | critical…low |
| `sg:capacityUnitsPerDay` | WorkCenter | integer | units/day |
| `sg:docType` | Document | string | contract, sop, … |

## Instance example

```turtle
sgd:sup-magtech a sg:StrategicSupplier ;
    sg:name "Shenzhen MagTech Co., Ltd" ;
    sg:country "CN" ;
    sg:status "approved" ;
    sg:riskScore 78 ;
    sg:leadTimeDays 96 ;
    sg:onTimeDeliveryPct 82.4 ;
    sg:defectRatePpm 420 ;
    sg:spendEur 4600000 .

sgd:sup-magtech sg:supplies sgd:mat-ndfeb .
sgd:mat-ndfeb a sg:RawMaterial ;
    sg:sku "RM-NDFEB-N42" ;
    sg:criticality "high" ;
    sg:singleSource true .

sgd:prd-ax200 sg:incorporates sgd:mat-ndfeb .
sgd:prd-ax200 sg:soldTo sgd:cus-velocita .
sgd:rsk-ree a sg:RiskEvent ;
    sg:severity "critical" ;
    sg:status "open" ;
    sg:affectsSupplier sgd:sup-magtech .
```

## SHACL

`owl/supply-chain.shacl.ttl` turns `requiredProps` into `sh:NodeShape` definitions with `sh:minCount 1` and the expected datatype:

```turtle
sg:SupplierShape a sh:NodeShape ;
  sh:targetClass sg:Supplier ;
  sh:property [ sh:path sg:name ; sh:minCount 1 ; sh:datatype xsd:string ] ;
  sh:property [ sh:path sg:country ; sh:minCount 1 ; sh:datatype xsd:string ] ;
  sh:property [ sh:path sg:status ; sh:minCount 1 ; sh:datatype xsd:string ] .
```

The loader enforces the same list in TypeScript, so a graph that fails the shapes cannot be seeded.

## Querying the ontology in Neo4j

The ontology is loaded as data, so both halves of the model live in one database:

```cypher
// class hierarchy
MATCH (c:OntologyClass)-[:SUBCLASS_OF]->(p:OntologyClass)
RETURN p.id AS parent, collect(c.id) AS children ;

// which relations may leave Supplier, heaviest traversal first
MATCH (p:OntologyProperty)-[:DOMAIN]->(:OntologyClass { id: 'sg:Supplier' })
RETURN p.id AS property, p.range AS range, p.traversal AS weight
ORDER BY weight DESC ;

// instance shapes actually present in the graph
MATCH (n:Entity) RETURN n.type AS class, count(*) AS instances ORDER BY instances DESC ;
```
