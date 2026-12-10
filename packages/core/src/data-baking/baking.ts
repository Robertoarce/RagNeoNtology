import type { GraphEdge, GraphNode } from '@supplygraph/ontology';

/**
 * BakeGraph demo dataset — Marta's kitchen.
 *
 * Ten recipes, 23 ingredients, 10 techniques, 6 pieces of equipment, 4
 * allergens, 3 shops, 3 occasions and 3 people. Small enough to hold in your
 * head, structured enough that "which bakes are safe for Nina?" is a real
 * traversal rather than a keyword lookup.
 */

type RecipeRow = [
  id: string,
  type: string,
  label: string,
  servings: number,
  difficulty: string,
  prep: number,
  cook: number,
  rest: number,
  total: number,
  oven: number,
  cuisine: string,
  description: string,
];

const RECIPE_ROWS: RecipeRow[] = [
  ['rec-victoria-sponge', 'bk:Cake', 'Victoria sponge', 8, 'easy', 25, 25, 10, 60, 180, 'cui-british',
    'The plainest possible test of technique: equal weights of butter, sugar, flour and eggs, creamed and folded.'],
  ['rec-chocolate-brownies', 'bk:Cake', 'Salted chocolate brownies', 12, 'easy', 15, 25, 0, 40, 175, 'cui-american',
    'Fudgy, underbaked by design. The eggs are whisked hard for the shiny crust, then the flour is barely folded in.'],
  ['rec-banana-bread', 'bk:Cake', 'Banana bread', 10, 'easy', 15, 55, 0, 70, 170, 'cui-american',
    'A forgiving loaf that exists to rescue overripe bananas. Baking powder does the lifting, not yeast.'],
  ['rec-lemon-tart', 'bk:Pastry', 'Lemon tart', 8, 'medium', 40, 30, 120, 190, 170, 'cui-french',
    'Shortcrust blind-baked, filled with lemon curd and set in the fridge. The most temperature-sensitive bake here.'],
  ['rec-sourdough-loaf', 'bk:Bread', 'Sourdough loaf', 12, 'hard', 30, 45, 720, 795, 240, 'cui-british',
    'Flour, water, salt and a living starter. Almost all of the elapsed time is waiting, not working.'],
  ['rec-croissant', 'bk:Pastry', 'Croissants', 12, 'hard', 90, 20, 900, 1010, 200, 'cui-french',
    'Laminated dough: butter is folded into the dough in three turns, chilling between each one.'],
  ['rec-cinnamon-rolls', 'bk:Bread', 'Cinnamon rolls', 12, 'medium', 40, 25, 120, 185, 180, 'cui-american',
    'An enriched yeasted dough, rolled with brown sugar and cinnamon. Proving is the whole game.'],
  ['rec-pizza-dough', 'bk:Bread', 'Pizza dough', 4, 'easy', 20, 10, 1440, 1470, 250, 'cui-italian',
    '00 flour, water, salt, a little yeast and a long cold rest in the fridge.'],
  ['rec-buttermilk-scones', 'bk:Biscuit', 'Buttermilk scones', 8, 'easy', 15, 15, 0, 30, 200, 'cui-british',
    'Best made with a light hand: fold the dough twice and stop, or the scones turn tough.'],
  ['rec-almond-cake', 'bk:Cake', 'Almond and lemon cake', 8, 'medium', 20, 35, 0, 55, 170, 'cui-french',
    'A ground-almond cake with no wheat flour at all. Dense, moist and nutty; the one bake in the book that Nina cannot touch.'],
  ['rec-ccc', 'bk:Biscuit', 'Chocolate chip cookies', 24, 'easy', 20, 12, 60, 92, 180, 'cui-american',
    'Creamed butter and sugar, chilled before baking so the cookies spread less and stay chewy.'],
];

type IngredientRow = [
  id: string,
  type: string,
  label: string,
  category: string,
  unit: string,
  price: number,
  inPantry: boolean,
  description: string,
];

const INGREDIENT_ROWS: IngredientRow[] = [
  ['ing-flour-plain', 'bk:DryIngredient', 'Plain flour', 'flour', 'g', 0.09, true,
    'Soft wheat flour, about 10% protein. The default for cakes, biscuits and scones.'],
  ['ing-flour-bread', 'bk:DryIngredient', 'Strong white bread flour', 'flour', 'g', 0.11, true,
    'High-protein flour that forms a strong gluten network for sourdough and croissants.'],
  ['ing-flour-00', 'bk:DryIngredient', 'Type 00 flour', 'flour', 'g', 0.14, false,
    'Finely milled Italian flour for pizza; stretches without tearing.'],
  ['ing-almond-flour', 'bk:DryIngredient', 'Ground almonds', 'flour', 'g', 0.9, false,
    'Nut flour used for gluten-free bakes and frangipane.'],
  ['ing-butter', 'bk:DairyIngredient', 'Unsalted butter', 'dairy', 'g', 0.85, true,
    'The workhorse fat: aerates when creamed, laminates when rolled, browns when heated.'],
  ['ing-milk', 'bk:DairyIngredient', 'Whole milk', 'dairy', 'ml', 0.1, true,
    'Whole milk, 3.5% fat.'],
  ['ing-buttermilk', 'bk:DairyIngredient', 'Buttermilk', 'dairy', 'ml', 0.22, false,
    'Cultured and acidic: reacts with bicarbonate and tenderises the crumb.'],
  ['ing-double-cream', 'bk:DairyIngredient', 'Double cream', 'dairy', 'ml', 0.65, false,
    '48% fat cream. Whips and enriches.'],
  ['ing-cream-cheese', 'bk:DairyIngredient', 'Cream cheese', 'dairy', 'g', 0.9, false,
    'Full-fat cream cheese for frosting and cheesecake.'],
  ['ing-eggs', 'bk:Ingredient', 'Free-range eggs', 'eggs', 'whole', 0.42, true,
    'Large eggs. Structure, moisture, colour and lift; the one ingredient with no true substitute.'],
  ['ing-caster-sugar', 'bk:Sweetener', 'Caster sugar', 'sugar', 'g', 0.12, true,
    'Fine white sugar that dissolves quickly in creamed mixtures.'],
  ['ing-brown-sugar', 'bk:Sweetener', 'Light brown sugar', 'sugar', 'g', 0.16, true,
    'Sugar with molasses; adds moisture and a caramel note.'],
  ['ing-salt', 'bk:DryIngredient', 'Fine sea salt', 'seasoning', 'tsp', 0.02, true,
    'Salt is not optional in baking: it tightens gluten and makes sweetness taste like something.'],
  ['ing-yeast', 'bk:Leavener', 'Instant yeast', 'leavening', 'g', 0.3, true,
    'Dried yeast. Fast and predictable, unlike a starter.'],
  ['ing-starter', 'bk:Leavener', 'Sourdough starter', 'leavening', 'g', 0, true,
    'A live culture of wild yeast and bacteria. Needs feeding; gives flavour and keeping quality.'],
  ['ing-baking-powder', 'bk:Leavener', 'Baking powder', 'leavening', 'tsp', 0.04, true,
    'Bicarbonate plus acid, twice-acting. The leavener for quick breads and cakes.'],
  ['ing-chocolate-70', 'bk:Flavour', 'Dark chocolate 70%', 'chocolate', 'g', 0.7, false,
    'Couverture chocolate, 70% cocoa solids.'],
  ['ing-cocoa', 'bk:Flavour', 'Dutch-process cocoa', 'chocolate', 'g', 0.6, true,
    'Alkalised cocoa: darker, smoother, less acidic.'],
  ['ing-vanilla', 'bk:Flavour', 'Vanilla extract', 'flavour', 'tsp', 0.9, true,
    'Real extract, not essence.'],
  ['ing-cinnamon', 'bk:Flavour', 'Ground cinnamon', 'spice', 'tsp', 0.1, true,
    'Ground cassia cinnamon, the bakery default.'],
  ['ing-lemon', 'bk:Produce', 'Lemons', 'produce', 'whole', 0.4, true,
    'Zest for aroma, juice for acid.'],
  ['ing-banana', 'bk:Produce', 'Bananas', 'produce', 'whole', 0.25, true,
    'Must be heavily speckled; underripe bananas are starchy and bland.'],
  ['ing-olive-oil', 'bk:Fat', 'Olive oil', 'fat', 'ml', 0.7, true,
    'Liquid fat. Works in pizza dough and some cakes, but cannot be creamed.'],
];

type TechniqueRow = [id: string, label: string, minutes: number, description: string];

const TECHNIQUE_ROWS: TechniqueRow[] = [
  ['tech-creaming', 'Creaming', 10,
    'Beating butter and sugar until pale and fluffy. Traps air that later expands in the oven; under-creaming gives a flat cake.'],
  ['tech-whisking', 'Whisking', 5,
    'Whipping eggs or cream to incorporate air. For brownies it builds the shiny crust; for sponges it is the only lift.'],
  ['tech-folding', 'Folding', 3,
    'Cutting and turning a light mixture through a heavy one. Over-folding knocks out air and develops gluten.'],
  ['tech-kneading', 'Kneading', 12,
    'Working dough to develop gluten. The dough should become smooth and elastic.'],
  ['tech-lamination', 'Lamination', 45,
    'Rolling butter into dough and folding it in turns. Every turn multiplies the layers; warm butter tears them.'],
  ['tech-proofing', 'Proofing', 120,
    'Letting yeasted dough rise. Too short gives a dense crumb, too long gives a collapse.'],
  ['tech-blind-baking', 'Blind baking', 20,
    'Baking a pastry case empty, lined with paper and weights, so the base sets before the filling goes in.'],
  ['tech-tempering', 'Tempering', 15,
    'Bringing an ingredient slowly to temperature — eggs or chocolate — so it does not seize or scramble.'],
  ['tech-chilling', 'Chilling', 60,
    'Resting dough or filling in the fridge. Firms butter, hydrates flour and stops spread.'],
  ['tech-caramelising', 'Caramelising', 8,
    'Cooking sugar until it browns. The window between caramel and burnt is seconds.'],
];

const EQUIPMENT_ROWS: Array<[id: string, label: string, category: string, maxTemp: number, capacity: string, description: string]> = [
  ['eq-oven', 'The flat’s oven', 'appliance', 220, 'one shelf', 'A small fan oven that runs hot at the back and tops out at 220 °C.'],
  ['eq-stand-mixer', 'Stand mixer', 'appliance', 0, '3.5 l bowl', 'Hands-free creaming and kneading. The one appliance that changes what is possible.'],
  ['eq-proving-basket', 'Proving basket', 'tool', 0, '1 kg dough', 'Cane banneton that holds a shaped loaf while it proofs.'],
  ['eq-cast-iron-pot', 'Cast-iron pot', 'tool', 260, '4.5 l', 'Heavy lidded pot that traps steam for the first part of a bread bake.'],
  ['eq-tart-tin', 'Loose-bottom tart tin', 'tool', 240, '23 cm', 'Loose base so the tart can be released without breaking the crust.'],
  ['eq-thermometer', 'Probe thermometer', 'tool', 300, 'instant read', 'Measures dough and butter temperature, which is what lamination really depends on.'],
];

const ALLERGEN_ROWS: Array<[id: string, label: string, description: string]> = [
  ['alg-gluten', 'Gluten', 'Wheat protein. Present in every flour except almond flour.'],
  ['alg-dairy', 'Dairy', 'Milk protein and lactose. Present in butter, milk, cream and cream cheese.'],
  ['alg-egg', 'Egg', 'Egg white and yolk proteins.'],
  ['alg-nuts', 'Tree nuts', 'Includes almonds and therefore ground almonds.'],
];

const SHOP_ROWS: Array<[id: string, label: string, description: string]> = [
  ['shop-corner', 'The corner shop', 'Open late, good for dairy and chocolate, expensive for flour.'],
  ['shop-supplier', 'Bakery supplier', 'Bulk flour, yeast and starter. Weekday deliveries only.'],
  ['shop-market', 'Saturday farmers market', 'Fruit, eggs and the good butter. Saturdays only.'],
];

const OCCASION_ROWS: Array<[id: string, label: string, date: string, author: string, description: string]> = [
  ['occ-brunch', 'Sunday brunch', '2026-12-14', 'Marta', 'Six people, one table, everything on it made the same morning.'],
  ['occ-bake-sale', 'Office bake sale', '2026-12-18', 'Marta', 'Twenty-odd colleagues, no fridge, everything has to survive a morning on a desk.'],
  ['occ-birthday', 'Nina’s birthday', '2026-12-21', 'Nina', 'Nine guests, one of whom cannot have nuts and one of whom cannot have dairy.'],
];

const PERSON_ROWS: Array<[id: string, label: string, note: string, description: string]> = [
  ['per-marta', 'Marta', 'baker', 'Does the baking. Owns the oven and the sourdough starter.'],
  ['per-nina', 'Nina', 'nut allergy', 'Severely allergic to tree nuts. Reads every label.'],
  ['per-tom', 'Tom', 'dairy-free', 'Avoids dairy entirely, including butter.'],
];

const CUISINE_ROWS: Array<[id: string, label: string, description: string]> = [
  ['cui-british', 'British', 'Sponges, scones, sourdough and puddings.'],
  ['cui-french', 'French', 'Laminated pastry, tarts and careful temperatures.'],
  ['cui-american', 'American', 'Brownies, cookies and loaf cakes.'],
  ['cui-italian', 'Italian', 'Pizza and slow cold doughs.'],
];

// ─── nodes ──────────────────────────────────────────────────────────────────
const RECIPE_NODES: GraphNode[] = RECIPE_ROWS.map(
  ([id, type, label, servings, difficulty, prep, cook, rest, total, oven, cuisine, description]) => ({
    id,
    type,
    label,
    description,
    props: {
      name: label,
      servings,
      difficulty,
      prepMinutes: prep,
      cookMinutes: cook,
      restMinutes: rest,
      totalMinutes: total,
      ovenTempC: oven,
      cuisine,
      status: 'tested',
    },
  }),
);

const INGREDIENT_NODES: GraphNode[] = INGREDIENT_ROWS.map(
  ([id, type, label, category, unit, price, inPantry, description]) => ({
    id,
    type,
    label,
    description,
    props: {
      name: label,
      category,
      unit,
      pricePerUnit: price,
      inPantry,
      status: inPantry ? 'in stock' : 'to buy',
    },
  }),
);

const TECHNIQUE_NODES: GraphNode[] = TECHNIQUE_ROWS.map(([id, label, minutes, description]) => ({
  id,
  type: 'bk:Technique',
  label,
  description,
  props: { name: label, durationMinutes: minutes, category: 'method' },
}));

const EQUIPMENT_NODES: GraphNode[] = EQUIPMENT_ROWS.map(
  ([id, label, category, maxTemp, capacity, description]) => ({
    id,
    type: 'bk:Equipment',
    label,
    description,
    props: { name: label, category, maxTempC: maxTemp, capacity },
  }),
);

const ALLERGEN_NODES: GraphNode[] = ALLERGEN_ROWS.map(([id, label, description]) => ({
  id,
  type: 'bk:Allergen',
  label,
  description,
  props: { name: label, category: 'allergen' },
}));

const SHOP_NODES: GraphNode[] = SHOP_ROWS.map(([id, label, description]) => ({
  id,
  type: 'bk:Shop',
  label,
  description,
  props: { name: label, category: 'retail' },
}));

const OCCASION_NODES: GraphNode[] = OCCASION_ROWS.map(([id, label, date, author, description]) => ({
  id,
  type: 'bk:Occasion',
  label,
  description,
  props: { name: label, date, author, category: 'event' },
}));

const PERSON_NODES: GraphNode[] = PERSON_ROWS.map(([id, label, note, description]) => ({
  id,
  type: 'bk:Person',
  label,
  description,
  props: { name: label, note, category: 'guest' },
}));

const CUISINE_NODES: GraphNode[] = CUISINE_ROWS.map(([id, label, description]) => ({
  id,
  type: 'bk:Cuisine',
  label,
  description,
  props: { name: label, category: 'cuisine' },
}));

// ─── edges ──────────────────────────────────────────────────────────────────
const edge = (from: string, rel: string, to: string, props?: Record<string, number | string>): GraphEdge => ({
  from,
  rel,
  to,
  ...(props ? { props } : {}),
});

/** recipe -> [ingredient, grams] */
const RECIPE_INGREDIENTS: Record<string, Array<[string, number]>> = {
  'rec-victoria-sponge': [
    ['ing-butter', 200],
    ['ing-caster-sugar', 200],
    ['ing-eggs', 4],
    ['ing-flour-plain', 200],
    ['ing-vanilla', 1],
  ],
  'rec-chocolate-brownies': [
    ['ing-butter', 200],
    ['ing-chocolate-70', 200],
    ['ing-caster-sugar', 250],
    ['ing-eggs', 3],
    ['ing-flour-plain', 120],
    ['ing-cocoa', 30],
  ],
  'rec-banana-bread': [
    ['ing-banana', 3],
    ['ing-flour-plain', 250],
    ['ing-brown-sugar', 150],
    ['ing-butter', 120],
    ['ing-eggs', 2],
    ['ing-baking-powder', 1],
    ['ing-cinnamon', 1],
  ],
  'rec-lemon-tart': [
    ['ing-flour-plain', 250],
    ['ing-butter', 125],
    ['ing-caster-sugar', 200],
    ['ing-eggs', 4],
    ['ing-lemon', 3],
    ['ing-double-cream', 100],
  ],
  'rec-sourdough-loaf': [
    ['ing-flour-bread', 500],
    ['ing-starter', 100],
    ['ing-salt', 10],
  ],
  'rec-croissant': [
    ['ing-flour-bread', 500],
    ['ing-butter', 300],
    ['ing-milk', 200],
    ['ing-caster-sugar', 50],
    ['ing-yeast', 10],
    ['ing-salt', 10],
  ],
  'rec-cinnamon-rolls': [
    ['ing-flour-bread', 500],
    ['ing-milk', 250],
    ['ing-butter', 100],
    ['ing-brown-sugar', 150],
    ['ing-cinnamon', 2],
    ['ing-yeast', 10],
  ],
  'rec-pizza-dough': [
    ['ing-flour-00', 500],
    ['ing-yeast', 5],
    ['ing-salt', 10],
    ['ing-olive-oil', 20],
  ],
  'rec-buttermilk-scones': [
    ['ing-flour-plain', 350],
    ['ing-butter', 85],
    ['ing-buttermilk', 150],
    ['ing-baking-powder', 2],
    ['ing-salt', 1],
    ['ing-caster-sugar', 30],
  ],
  'rec-almond-cake': [
    ['ing-almond-flour', 200],
    ['ing-butter', 150],
    ['ing-caster-sugar', 150],
    ['ing-eggs', 3],
    ['ing-lemon', 1],
  ],
  'rec-ccc': [
    ['ing-flour-plain', 250],
    ['ing-butter', 170],
    ['ing-brown-sugar', 200],
    ['ing-caster-sugar', 100],
    ['ing-eggs', 1],
    ['ing-chocolate-70', 200],
    ['ing-vanilla', 1],
    ['ing-salt', 1],
  ],
};

const RECIPE_TECHNIQUES: Record<string, string[]> = {
  'rec-victoria-sponge': ['tech-creaming', 'tech-whisking', 'tech-folding'],
  'rec-chocolate-brownies': ['tech-whisking', 'tech-folding'],
  'rec-banana-bread': ['tech-creaming', 'tech-folding'],
  'rec-lemon-tart': ['tech-blind-baking', 'tech-whisking', 'tech-chilling'],
  'rec-sourdough-loaf': ['tech-kneading', 'tech-folding', 'tech-proofing'],
  'rec-croissant': ['tech-kneading', 'tech-lamination', 'tech-chilling', 'tech-proofing'],
  'rec-cinnamon-rolls': ['tech-kneading', 'tech-proofing'],
  'rec-pizza-dough': ['tech-kneading', 'tech-proofing', 'tech-chilling'],
  'rec-buttermilk-scones': ['tech-folding'],
  'rec-ccc': ['tech-creaming', 'tech-chilling', 'tech-folding'],
  'rec-almond-cake': ['tech-creaming', 'tech-folding'],
};

const RECIPE_EQUIPMENT: Record<string, string[]> = {
  'rec-victoria-sponge': ['eq-oven', 'eq-stand-mixer'],
  'rec-chocolate-brownies': ['eq-oven', 'eq-stand-mixer'],
  'rec-banana-bread': ['eq-oven', 'eq-stand-mixer'],
  'rec-lemon-tart': ['eq-oven', 'eq-tart-tin'],
  'rec-sourdough-loaf': ['eq-oven', 'eq-proving-basket', 'eq-cast-iron-pot'],
  'rec-croissant': ['eq-oven', 'eq-thermometer'],
  'rec-cinnamon-rolls': ['eq-oven', 'eq-stand-mixer'],
  'rec-pizza-dough': ['eq-oven'],
  'rec-buttermilk-scones': ['eq-oven'],
  'rec-ccc': ['eq-oven', 'eq-stand-mixer'],
  'rec-almond-cake': ['eq-oven', 'eq-stand-mixer'],
};

export const BAKING_EDGES: GraphEdge[] = [
  // recipe → ingredient
  ...Object.entries(RECIPE_INGREDIENTS).flatMap(([recipeId, items]) =>
    items.map(([ingredientId, grams]) =>
      edge(recipeId, 'bk:usesIngredient', ingredientId, { quantity: grams }),
    ),
  ),
  // recipe → cuisine
  ...RECIPE_ROWS.map(([id, , , , , , , , , , cuisine]) => edge(id, 'bk:cuisineOf', cuisine)),
  // recipe → technique
  ...Object.entries(RECIPE_TECHNIQUES).flatMap(([recipeId, techniques]) =>
    techniques.map((techniqueId) => edge(recipeId, 'bk:requiresTechnique', techniqueId)),
  ),
  // technique ordering
  edge('tech-creaming', 'bk:precedes', 'tech-folding'),
  edge('tech-whisking', 'bk:precedes', 'tech-folding'),
  edge('tech-kneading', 'bk:precedes', 'tech-proofing'),
  edge('tech-lamination', 'bk:precedes', 'tech-proofing'),
  edge('tech-lamination', 'bk:precedes', 'tech-chilling'),
  edge('tech-chilling', 'bk:precedes', 'tech-proofing'),
  // recipe → equipment
  ...Object.entries(RECIPE_EQUIPMENT).flatMap(([recipeId, equipment]) =>
    equipment.map((equipmentId) => edge(recipeId, 'bk:usesEquipment', equipmentId)),
  ),
  // technique → equipment
  edge('tech-creaming', 'bk:needsEquipment', 'eq-stand-mixer'),
  edge('tech-proofing', 'bk:needsEquipment', 'eq-proving-basket'),
  edge('tech-blind-baking', 'bk:needsEquipment', 'eq-tart-tin'),
  edge('tech-lamination', 'bk:needsEquipment', 'eq-thermometer'),
  edge('tech-tempering', 'bk:needsEquipment', 'eq-thermometer'),

  // allergens
  edge('ing-flour-plain', 'bk:containsAllergen', 'alg-gluten'),
  edge('ing-flour-bread', 'bk:containsAllergen', 'alg-gluten'),
  edge('ing-flour-00', 'bk:containsAllergen', 'alg-gluten'),
  edge('ing-butter', 'bk:containsAllergen', 'alg-dairy'),
  edge('ing-milk', 'bk:containsAllergen', 'alg-dairy'),
  edge('ing-buttermilk', 'bk:containsAllergen', 'alg-dairy'),
  edge('ing-double-cream', 'bk:containsAllergen', 'alg-dairy'),
  edge('ing-cream-cheese', 'bk:containsAllergen', 'alg-dairy'),
  edge('ing-eggs', 'bk:containsAllergen', 'alg-egg'),
  edge('ing-almond-flour', 'bk:containsAllergen', 'alg-nuts'),

  // substitutions — "X can be used instead of Y"
  edge('ing-olive-oil', 'bk:substituteFor', 'ing-butter'),
  edge('ing-milk', 'bk:substituteFor', 'ing-buttermilk'),
  edge('ing-almond-flour', 'bk:substituteFor', 'ing-flour-plain'),
  edge('ing-flour-bread', 'bk:substituteFor', 'ing-flour-plain'),
  edge('ing-flour-00', 'bk:substituteFor', 'ing-flour-plain'),
  edge('ing-double-cream', 'bk:substituteFor', 'ing-milk'),
  edge('ing-brown-sugar', 'bk:substituteFor', 'ing-caster-sugar'),
  edge('ing-banana', 'bk:substituteFor', 'ing-eggs'),
  edge('ing-baking-powder', 'bk:substituteFor', 'ing-yeast'),
  edge('ing-cream-cheese', 'bk:substituteFor', 'ing-butter'),

  // shops
  ...['ing-flour-plain', 'ing-flour-bread', 'ing-flour-00', 'ing-yeast', 'ing-starter', 'ing-baking-powder', 'ing-salt'].map(
    (id) => edge(id, 'bk:boughtAt', 'shop-supplier'),
  ),
  ...['ing-butter', 'ing-milk', 'ing-buttermilk', 'ing-double-cream', 'ing-cream-cheese', 'ing-chocolate-70', 'ing-cocoa', 'ing-vanilla'].map(
    (id) => edge(id, 'bk:boughtAt', 'shop-corner'),
  ),
  ...['ing-lemon', 'ing-banana', 'ing-eggs', 'ing-almond-flour'].map((id) =>
    edge(id, 'bk:boughtAt', 'shop-market'),
  ),

  // occasions and people
  edge('rec-victoria-sponge', 'bk:servesAt', 'occ-brunch'),
  edge('rec-buttermilk-scones', 'bk:servesAt', 'occ-brunch'),
  edge('rec-banana-bread', 'bk:servesAt', 'occ-brunch'),
  edge('rec-ccc', 'bk:servesAt', 'occ-bake-sale'),
  edge('rec-chocolate-brownies', 'bk:servesAt', 'occ-bake-sale'),
  edge('rec-cinnamon-rolls', 'bk:servesAt', 'occ-bake-sale'),
  edge('rec-lemon-tart', 'bk:servesAt', 'occ-birthday'),
  edge('rec-croissant', 'bk:servesAt', 'occ-birthday'),
  edge('rec-almond-cake', 'bk:servesAt', 'occ-birthday'),
  edge('occ-brunch', 'bk:attendedBy', 'per-marta'),
  edge('occ-brunch', 'bk:attendedBy', 'per-nina'),
  edge('occ-brunch', 'bk:attendedBy', 'per-tom'),
  edge('occ-bake-sale', 'bk:attendedBy', 'per-tom'),
  edge('occ-birthday', 'bk:attendedBy', 'per-nina'),
  edge('occ-birthday', 'bk:attendedBy', 'per-marta'),
  edge('per-nina', 'bk:allergicTo', 'alg-nuts'),
  edge('per-tom', 'bk:allergicTo', 'alg-dairy'),
  edge('per-nina', 'bk:loves', 'rec-lemon-tart'),
  edge('per-marta', 'bk:loves', 'rec-sourdough-loaf'),
  edge('per-tom', 'bk:loves', 'rec-sourdough-loaf'),

  // pairings
  edge('rec-buttermilk-scones', 'bk:pairsWith', 'rec-lemon-tart'),
  edge('rec-victoria-sponge', 'bk:pairsWith', 'rec-buttermilk-scones'),
  edge('rec-chocolate-brownies', 'bk:pairsWith', 'rec-ccc'),
  edge('rec-croissant', 'bk:pairsWith', 'rec-lemon-tart'),
];

export const BAKING_NODES: GraphNode[] = [
  ...RECIPE_NODES,
  ...INGREDIENT_NODES,
  ...TECHNIQUE_NODES,
  ...EQUIPMENT_NODES,
  ...ALLERGEN_NODES,
  ...SHOP_NODES,
  ...OCCASION_NODES,
  ...PERSON_NODES,
  ...CUISINE_NODES,
];
