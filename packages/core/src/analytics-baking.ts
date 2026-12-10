import type { GraphStore, NodeDTO, SubgraphDTO } from './store/types.js';
import { documentClassIds } from './domains.js';

/**
 * Kitchen analytics — the baking analogue of supplier exposure.
 *
 * "If I run out of butter, what can't I bake, for whom, and what can I swap in?"
 * is the same traversal shape as "if this supplier stops, which products and
 * customers are exposed" — which is the point of putting the ontology first.
 */

const RECIPE_CLASSES = ['bk:Cake', 'bk:Bread', 'bk:Pastry', 'bk:Biscuit'];
const INGREDIENT_CLASSES = [
  'bk:Ingredient',
  'bk:DryIngredient',
  'bk:DairyIngredient',
  'bk:Leavener',
  'bk:Sweetener',
  'bk:Fat',
  'bk:Flavour',
  'bk:Produce',
];
const KITCHEN_CLASSES = [
  ...RECIPE_CLASSES,
  ...INGREDIENT_CLASSES,
  'bk:Allergen',
  'bk:Occasion',
  'bk:Person',
  'bk:Shop',
  'bk:Cuisine',
];

const EXCLUDED = documentClassIds();

export interface KitchenSource {
  ingredient: NodeDTO;
  recipeCount: number;
  allergens: string[];
  inPantry: boolean;
}

export interface KitchenImpact {
  seed: NodeDTO;
  subgraph: SubgraphDTO;
  recipes: Array<{ recipe: NodeDTO; path: string[] }>;
  occasions: NodeDTO[];
  people: NodeDTO[];
  allergens: NodeDTO[];
  substitutions: NodeDTO[];
  metrics: {
    recipesAffected: number;
    servingsAffected: number;
    peopleAffected: number;
    allergensInvolved: number;
    substitutesAvailable: number;
  };
}

export interface SubstitutionRow {
  ingredient: NodeDTO;
  substitutes: NodeDTO[];
  usedIn: number;
  addsAllergens: string[];
  inPantry: boolean;
}

export interface SafetyRow {
  person: NodeDTO;
  avoids: NodeDTO[];
  safe: NodeDTO[];
  unsafe: NodeDTO[];
}

function bfsPath(subgraph: SubgraphDTO, fromId: string, toId: string): string[] {
  const adjacency = new Map<string, string[]>();
  for (const edge of subgraph.edges) {
    if (!['bk:usesIngredient', 'bk:servesAt', 'bk:attendedBy', 'bk:containsAllergen'].includes(edge.rel)) {
      continue;
    }
    adjacency.set(edge.source, [...(adjacency.get(edge.source) ?? []), edge.target]);
    adjacency.set(edge.target, [...(adjacency.get(edge.target) ?? []), edge.source]);
  }
  const prev = new Map<string, string>();
  const seen = new Set([fromId]);
  const queue = [fromId];
  while (queue.length) {
    const current = queue.shift()!;
    if (current === toId) break;
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      prev.set(next, current);
      queue.push(next);
    }
  }
  if (!seen.has(toId)) return [];
  const path = [toId];
  let cursor = toId;
  while (cursor !== fromId) {
    const parent = prev.get(cursor);
    if (!parent) return [];
    path.unshift(parent);
    cursor = parent;
  }
  return path;
}

async function ingredients(store: GraphStore): Promise<NodeDTO[]> {
  const rows = await Promise.all(INGREDIENT_CLASSES.map((classId) => store.listByClass(classId, 200)));
  return rows.flat();
}

/** Ingredients as pickable sources, with how many recipes each one reaches. */
export async function kitchenSources(store: GraphStore): Promise<KitchenSource[]> {
  const list = await ingredients(store);
  if (!list.length) return [];
  const graph = await store.neighbors(
    list.map((item) => item.id),
    { depth: 1, limit: 400, includeClasses: [...RECIPE_CLASSES, 'bk:Allergen'], excludeClasses: EXCLUDED },
  );

  const recipesByIngredient = new Map<string, Set<string>>();
  const allergensByIngredient = new Map<string, string[]>();

  for (const edge of graph.edges) {
    if (edge.rel === 'bk:usesIngredient') {
      const set = recipesByIngredient.get(edge.target) ?? new Set<string>();
      set.add(edge.source);
      recipesByIngredient.set(edge.target, set);
    }
    if (edge.rel === 'bk:containsAllergen') {
      const label = graph.nodes.find((node) => node.id === edge.target)?.label ?? edge.target;
      allergensByIngredient.set(edge.source, [...(allergensByIngredient.get(edge.source) ?? []), label]);
    }
  }

  return list
    .map((ingredient) => ({
      ingredient,
      recipeCount: (recipesByIngredient.get(ingredient.id) ?? new Set<string>()).size,
      allergens: allergensByIngredient.get(ingredient.id) ?? [],
      inPantry: ingredient.props.inPantry === true,
    }))
    .sort((a, b) => b.recipeCount - a.recipeCount || a.ingredient.label.localeCompare(b.ingredient.label));
}

/** Everything affected when one ingredient is unavailable. */
export async function kitchenImpact(store: GraphStore, ingredientId: string): Promise<KitchenImpact | null> {
  const seed = await store.getNode(ingredientId);
  if (!seed) return null;

  const subgraph = await store.neighbors([ingredientId], {
    depth: 3,
    limit: 160,
    includeClasses: KITCHEN_CLASSES,
    excludeClasses: EXCLUDED,
  });

  const recipes = subgraph.nodes
    .filter((node) => RECIPE_CLASSES.includes(node.type))
    .map((recipe) => ({ recipe, path: bfsPath(subgraph, ingredientId, recipe.id) }))
    .sort((a, b) => a.recipe.label.localeCompare(b.recipe.label));

  const occasions = subgraph.nodes.filter((node) => node.type === 'bk:Occasion');
  const people = subgraph.nodes.filter((node) => node.type === 'bk:Person');
  const allergens = subgraph.nodes.filter((node) => node.type === 'bk:Allergen');
  const substitutions = subgraph.nodes.filter(
    (node) => INGREDIENT_CLASSES.includes(node.type) && node.id !== ingredientId,
  );

  const servings = recipes.reduce((total, entry) => total + Number(entry.recipe.props.servings ?? 0), 0);

  return {
    seed,
    subgraph,
    recipes,
    occasions,
    people,
    allergens,
    substitutions,
    metrics: {
      recipesAffected: recipes.length,
      servingsAffected: servings,
      peopleAffected: people.length,
      allergensInvolved: allergens.length,
      substitutesAvailable: subgraph.edges.filter(
        (edge) => edge.rel === 'bk:substituteFor' && edge.target === ingredientId,
      ).length,
    },
  };
}

/** Substitution table and per-person safety, the two questions people actually ask. */
export async function kitchenOverview(
  store: GraphStore,
): Promise<{ substitutions: SubstitutionRow[]; safety: SafetyRow[] }> {
  const [list, recipes, people] = await Promise.all([
    ingredients(store),
    Promise.all(RECIPE_CLASSES.map((classId) => store.listByClass(classId, 200))).then((rows) => rows.flat()),
    store.listByClass('bk:Person', 50),
  ]);

  const ids = [...list.map((item) => item.id), ...recipes.map((item) => item.id), ...people.map((item) => item.id)];
  const graph = await store.neighbors(ids, {
    depth: 1,
    limit: 600,
    includeClasses: [...INGREDIENT_CLASSES, ...RECIPE_CLASSES, 'bk:Allergen', 'bk:Person', 'bk:Shop'],
    excludeClasses: EXCLUDED,
  });

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const label = (id: string) => nodeById.get(id)?.label ?? id;

  // ingredient -> allergens it carries
  const allergensOf = new Map<string, Set<string>>();
  for (const edge of graph.edges) {
    if (edge.rel !== 'bk:containsAllergen') continue;
    const set = allergensOf.get(edge.source) ?? new Set<string>();
    set.add(edge.target);
    allergensOf.set(edge.source, set);
  }

  // recipe -> allergens, through its ingredients (edges point recipe -> ingredient)
  const recipeAllergens = new Map<string, Set<string>>();
  const usedIn = new Map<string, number>();
  for (const edge of graph.edges) {
    if (edge.rel !== 'bk:usesIngredient') continue;
    const set = recipeAllergens.get(edge.source) ?? new Set<string>();
    for (const allergen of allergensOf.get(edge.target) ?? []) set.add(allergen);
    recipeAllergens.set(edge.source, set);
    usedIn.set(edge.target, (usedIn.get(edge.target) ?? 0) + 1);
  }

  const substitutions: SubstitutionRow[] = list
    .map((ingredient) => {
      // "X substitutes for Y" is stored X -> Y, so the options for Y point at it.
      const substitutes = graph.edges
        .filter((edge) => edge.rel === 'bk:substituteFor' && edge.target === ingredient.id)
        .map((edge) => nodeById.get(edge.source))
        .filter((node): node is NodeDTO => !!node);
      const added = new Set<string>();
      for (const substitute of substitutes) {
        for (const allergen of allergensOf.get(substitute.id) ?? []) {
          if (!(allergensOf.get(ingredient.id) ?? new Set()).has(allergen)) added.add(label(allergen));
        }
      }
      return {
        ingredient,
        substitutes,
        usedIn: usedIn.get(ingredient.id) ?? 0,
        addsAllergens: [...added],
        inPantry: ingredient.props.inPantry === true,
      };
    })
    .sort((a, b) => b.usedIn - a.usedIn || a.ingredient.label.localeCompare(b.ingredient.label));

  const safety: SafetyRow[] = people.map((person) => {
    const avoids = graph.edges
      .filter((edge) => edge.rel === 'bk:allergicTo' && edge.source === person.id)
      .map((edge) => nodeById.get(edge.target))
      .filter((node): node is NodeDTO => !!node);
    const avoidIds = new Set(avoids.map((node) => node.id));
    const safe: NodeDTO[] = [];
    const unsafe: NodeDTO[] = [];
    for (const recipe of recipes) {
      const allergens = recipeAllergens.get(recipe.id) ?? new Set<string>();
      const clash = [...allergens].some((allergen) => avoidIds.has(allergen));
      (clash ? unsafe : safe).push(recipe);
    }
    return { person, avoids, safe, unsafe };
  });

  return { substitutions, safety };
}

export interface ShoppingLine {
  ingredient: NodeDTO;
  quantity: number;
  unit: string;
  shop: string;
}

/** What to buy for an occasion: the recipes it serves, minus what is already in the pantry. */
export async function shoppingList(store: GraphStore, occasionId: string): Promise<ShoppingLine[]> {
  const graph = await store.neighbors([occasionId], {
    depth: 3,
    limit: 160,
    includeClasses: [...RECIPE_CLASSES, ...INGREDIENT_CLASSES, 'bk:Shop'],
    excludeClasses: EXCLUDED,
  });

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));

  // Only recipes actually served at this occasion. A two-hop walk also reaches
  // recipes through "this person loves that cake", which must not end up in the
  // shopping basket.
  const servedRecipes = new Set(
    graph.edges
      .filter((edge) => edge.rel === 'bk:servesAt' && edge.target === occasionId)
      .map((edge) => edge.source),
  );

  const shops = new Map<string, string>();
  for (const edge of graph.edges) {
    if (edge.rel === 'bk:boughtAt') {
      shops.set(edge.source, nodeById.get(edge.target)?.label ?? 'shop');
    }
  }

  const quantities = new Map<string, number>();
  for (const edge of graph.edges) {
    if (edge.rel !== 'bk:usesIngredient' || !servedRecipes.has(edge.source)) continue;
    const ingredient = nodeById.get(edge.target);
    if (!ingredient) continue;
    if (ingredient.props.inPantry === true) continue;
    const amount = Number(edge.props?.quantity ?? 0);
    quantities.set(ingredient.id, (quantities.get(ingredient.id) ?? 0) + amount);
  }

  return [...quantities.entries()]
    .map(([id, quantity]) => {
      const ingredient = nodeById.get(id)!;
      return {
        ingredient,
        quantity,
        unit: String(ingredient.props.unit ?? ''),
        shop: shops.get(id) ?? 'anywhere',
      };
    })
    .sort((a, b) => a.shop.localeCompare(b.shop) || a.ingredient.label.localeCompare(b.ingredient.label));
}
