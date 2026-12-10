# BakeGraph — the home baking ontology

Namespace: `https://w3id.org/bakegraph/ontology#` (prefix `bk:`)
Data namespace: `https://w3id.org/bakegraph/data/` (prefix `bkd:`)
Version 1.0.0 · 24 classes (21 concrete) · 21 object properties · 23 datatype properties
Source: `packages/ontology/src/baking/{classes,properties}.ts`

## Why a second domain

An ontology-driven retriever only proves its point if the ontology is genuinely swappable. Baking is as far from procurement as a demo gets:

| | Supply chain | Kitchen |
|---|---|---|
| Structure | bill of materials | recipe |
| Dependency | supplier → material | ingredient → recipe |
| Process | routing, operations | techniques, in order |
| Downstream | customer, revenue | guest, allergy |
| Risk | disruption | running out, or feeding the wrong person |

The retrieval code is identical. Only `packages/core/src/domains.ts` changes behaviour.

## Classes

```
bk:Thing
├── bk:Food
│   ├── bk:Ingredient
│   │   ├── bk:DryIngredient      flour, sugar, cocoa, salt
│   │   ├── bk:DairyIngredient    butter, milk, buttermilk, cream, cream cheese
│   │   ├── bk:Leavener           yeast, starter, baking powder
│   │   ├── bk:Sweetener          caster sugar, brown sugar
│   │   ├── bk:Fat                olive oil
│   │   ├── bk:Flavour            chocolate, cocoa, vanilla, cinnamon
│   │   └── bk:Produce            lemons, bananas
│   └── bk:Recipe
│       ├── bk:Cake  ├── bk:Bread  ├── bk:Pastry  └── bk:Biscuit
├── bk:Technique     creaming, whisking, folding, kneading, lamination,
│                    proofing, blind baking, tempering, chilling, caramelising
├── bk:Equipment     oven, stand mixer, proving basket, cast-iron pot, tart tin, thermometer
├── bk:Allergen      gluten, dairy, egg, tree nuts
├── bk:Cuisine       British, French, American, Italian
├── bk:Occasion      brunch, bake sale, birthday
├── bk:Person        Marta, Nina, Tom
├── bk:Shop          corner shop, bakery supplier, farmers market
└── bk:Document ──► bk:DocumentChunk
```

## Relations

| Property | Domain → Range | Traversal | Why it matters |
|---|---|---|---|
| `bk:usesIngredient` | Recipe → Ingredient | 1.0 | carries the **quantity** as a relationship property |
| `bk:containsAllergen` | Ingredient → Allergen | 1.0 | allergen propagation starts here |
| `bk:substituteFor` | Ingredient → Ingredient | 0.9 | "X can replace Y" — chains, and can add allergens |
| `bk:allergicTo` | Person → Allergen | 0.9 | turns a recipe into a risk for a specific guest |
| `bk:requiresTechnique` | Recipe → Technique | 0.9 | the process, not just the parts |
| `bk:servesAt` | Recipe → Occasion | 0.8 | why the bake exists |
| `bk:attendedBy` | Occasion → Person | 0.7 | who eats it |
| `bk:precedes` | Technique → Technique | 0.7 | ordering: lamination before proofing |
| `bk:boughtAt` | Ingredient → Shop | 0.5 | where the shopping list is grouped |
| `bk:cuisineOf`, `bk:pairsWith`, `bk:loves` | — | 0.4 | flavour of the graph, rarely traversed |

`traversal` is the retriever's weight when expanding a context subgraph. It is not a semantic strength.

## The dataset

11 recipes (Victoria sponge, brownies, banana bread, lemon tart, sourdough, croissants, cinnamon rolls, pizza dough, buttermilk scones, chocolate chip cookies, almond and lemon cake), 23 ingredients, 10 techniques, 6 pieces of equipment, 4 allergens, 3 shops, 3 occasions and 3 people.

Three modelling decisions carry the demo:

1. **Quantities live on the relationship**, not on the ingredient. `(rec-croissant)-[:USES_INGREDIENT {quantity: 300}]->(ing-butter)`. That is what makes a shopping list an aggregation rather than a lookup.
2. **Allergens are a separate node**, not a boolean. A person points at an allergen; an ingredient points at an allergen; the recipe inherits through its ingredients. The safety question is then a three-hop traversal, not a filter.
3. **Substitutions are directed** — `X substituteFor Y` means X can replace Y. The overview reverses the direction to answer "what can I use instead of butter?", and diffs the allergen sets to warn when the swap makes the bake unsafe for someone.

## Questions it answers

- *What can I use instead of buttermilk?* → `ing-milk substituteFor ing-buttermilk` plus the substitution guide passage.
- *Which bakes are safe for Nina?* → person → allergen → ingredient → recipe, per person.
- *Why did my sourdough come out dense?* → proving, folding, starter and the troubleshooting note.
- *What do I need to buy for Sunday brunch?* → occasion → served recipes → ingredients not in the pantry, grouped by shop.
- *If I run out of eggs, which recipes are affected?* → impact view: 6 recipes, servings, occasions, people.
- *How long does a croissant take?* → 1,010 minutes across three days, from the recipe and its techniques.

## Kitchen analytics

`packages/core/src/analytics-baking.ts` mirrors the supply-chain exposure queries:

| Function | Traversal | Output |
|---|---|---|
| `kitchenSources` | ingredient → recipes | pickable sources with recipe counts and allergens |
| `kitchenImpact` | ingredient → recipe → occasion → person | recipes, servings, people, allergens, swaps available |
| `kitchenOverview` | ingredients → recipes → allergens | substitution table and per-person safety |
| `shoppingList` | occasion → served recipes → ingredients → shops | quantities, grouped by shop, pantry excluded |

`shoppingList` deliberately filters to recipes linked by `servesAt`: a plain two-hop walk also reaches recipes through "Nina loves lemon tart", which must not end up in the basket.
