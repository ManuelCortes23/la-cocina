-- Seed ingredients for La Cocina (idempotent)
INSERT OR IGNORE INTO ingredients (id, name, category, in_stock, is_staple, is_perishable, simple_dinner_role) VALUES
  -- Proteins
  ('flank-steak',     'Flank steak',       'Protein', 0, 0, 1, 'protein'),
  ('skirt-steak',     'Skirt steak',       'Protein', 0, 0, 1, 'protein'),
  ('chuck-roast',     'Chuck roast',       'Protein', 0, 0, 1, NULL),
  ('ground-beef',     '80/20 ground beef', 'Protein', 1, 0, 1, NULL),
  ('salmon',          'Salmon fillets',    'Protein', 1, 0, 1, 'protein'),
  ('chicken-breast',  'Chicken breast',    'Protein', 0, 0, 1, 'protein'),

  -- Produce
  ('onion',           'Onion',             'Produce', 1, 0, 1, NULL),
  ('red-pepper',      'Red bell pepper',   'Produce', 1, 0, 1, NULL),
  ('yellow-pepper',   'Yellow bell pepper','Produce', 0, 0, 1, NULL),
  ('green-pepper',    'Green bell pepper', 'Produce', 1, 0, 1, NULL),
  ('green-onion',     'Green onions',      'Produce', 0, 0, 1, NULL),
  ('garlic',          'Garlic',            'Produce', 1, 0, 1, NULL),
  ('cilantro',        'Cilantro',          'Produce', 0, 0, 1, NULL),
  ('plantains',       'Ripe plantains',    'Produce', 0, 0, 1, NULL),
  ('avocado',         'Avocado',           'Produce', 1, 0, 1, NULL),
  ('microgreens',     'Microgreens',       'Produce', 1, 0, 1, NULL),
  ('sweet-potato',    'Sweet potato',      'Produce', 1, 0, 1, 'carb'),
  ('salad-greens',    'Salad greens',      'Produce', 1, 0, 1, 'base'),
  ('lime',            'Lime',              'Produce', 1, 0, 1, NULL),
  ('banana',          'Banana',            'Produce', 1, 0, 1, NULL),
  ('blueberries',     'Blueberries',       'Produce', 0, 0, 1, NULL),
  ('raspberries',     'Raspberries',       'Produce', 1, 0, 1, NULL),

  -- Pantry
  ('protein-powder',  'Protein powder',    'Pantry',  1, 0, 0, NULL),
  ('edamame',         'Edamame',           'Pantry',  1, 0, 0, NULL),
  ('black-beans',     'Black beans',       'Pantry',  1, 0, 0, NULL),
  ('white-rice',      'White rice',        'Pantry',  1, 0, 0, 'carb'),
  ('spaghetti',       'Spaghetti',         'Pantry',  1, 0, 0, 'carb'),
  ('tomato-sauce',    'Tomato sauce',      'Pantry',  1, 0, 0, NULL),
  ('tomato-paste',    'Tomato paste',      'Pantry',  0, 0, 0, NULL),
  ('pesto',           'Basil pesto',       'Pantry',  0, 0, 1, 'sauce'),
  ('peanut-butter',   'Peanut butter',     'Pantry',  1, 0, 0, NULL),
  ('granola',         'Granola',           'Pantry',  1, 0, 0, NULL),

  -- Dairy
  ('greek-yogurt',    'Greek yogurt',      'Dairy',   1, 0, 1, NULL),
  ('cottage-cheese',  'Cottage cheese',    'Dairy',   0, 0, 1, NULL),
  ('milk',            'Milk',              'Dairy',   1, 0, 1, NULL),
  ('queso-llanero',   'Queso llanero',     'Dairy',   0, 0, 1, NULL),

  -- Staples (assumed stocked, kept out of main shopping clutter)
  ('olive-oil',       'Olive oil',         'Spices',  1, 1, 0, NULL),
  ('neutral-oil',     'Neutral oil',       'Spices',  1, 1, 0, NULL),
  ('cumin',           'Ground cumin',      'Spices',  1, 1, 0, NULL),
  ('paprika',         'Paprika',           'Spices',  1, 1, 0, NULL),
  ('garlic-powder',   'Garlic powder',     'Spices',  1, 1, 0, NULL),
  ('salt',            'Salt & black pepper','Spices', 1, 1, 0, NULL);

-- Seed 5 dedicated recipes
INSERT OR IGNORE INTO recipes (id, title, subtitle, time_label, servings, image_url, tint, steps_json, notes) VALUES
  (
    'pabellon-criollo',
    'Pabellón Criollo',
    'Carne mechada · caraotas negras · white rice · tajadas',
    '2h 15m',
    '4 servings',
    '/images/pabellon.jpg',
    'linear-gradient(160deg, #fbf3e8 0%, #f8f2ea 55%, #f1f5ee 100%)',
    '["Cut flank steak across the grain into 3-inch sections and simmer with ½ onion, 3–4 smashed garlic cloves, salt, and water to cover (~90 min until pull-apart tender). Save at least 1 cup broth.","Shred the beef with two forks. Sauté ½ diced onion, ½ diced red bell pepper, 2 chopped green onions, and minced garlic in 1 tbsp oil. Stir in 2 tbsp tomato paste, 1 tsp cumin, and 1 tsp paprika, then simmer with shredded beef and ½–1 cup broth for 15–20 min.","In a small pot, sauté ¼ diced red bell pepper, 2 green onions, and 2 garlic cloves in 1 tbsp oil. Add ½ tsp each cumin, garlic powder, paprika, 1 can drained black beans, and ⅓ cup broth/water. Simmer 10–15 min, mash a spoonful for creaminess, and finish with cilantro.","Cook 1 cup white rice. Shallow-fry diagonal slices of ripe yellow-black plantains over medium heat 2–3 min per side until golden and caramelized. Plate with sliced avocado and grated queso llanero."]',
    'Allow 15–20 min prep (mostly while beef simmers). Great to make beef and beans a day ahead.'
  ),
  (
    'bolognese-pasta',
    'Home-Style Bolognese',
    'Pureed onion & peppers · 80/20 beef · 1 hr slow simmer',
    '1h 30m',
    '4–6 servings',
    '/images/bolognese.jpg',
    'linear-gradient(160deg, #fbf1ee 0%, #f8f3ec 55%, #f5efe9 100%)',
    '["Puree 1 onion, 1 green bell pepper, and 1 red or yellow bell pepper until smooth. Mash directly into raw 80/20 ground beef with olive oil and salt until well combined.","Cook on medium-high heat for 20–40 min, breaking up occasionally, until all visible moisture evaporates and the beef sizzles and lightly browns.","Pour in 1–2 cans of tomato sauce, drop heat to low, and simmer uncovered (or lid slightly ajar) for 1 hour, stirring occasionally.","Boil spaghetti in salted water during the last 10–12 minutes and toss with the sauce."]',
    'Evaporating all vegetable and meat moisture before adding tomato sauce is what builds the deep flavor.'
  ),
  (
    'salmon-bowl',
    'Salmon Bowl',
    'Pan-seared salmon · sweet potato · edamame · lime yogurt',
    '25 min',
    '2 servings',
    '/images/salmon-bowl.jpg',
    'linear-gradient(160deg, #eef6f1 0%, #fbf5ee 55%, #f4f7f2 100%)',
    '["Roast or pan-cook cubed sweet potato until tender and caramelized at the edges.","Pan-sear seasoned salmon fillets on the stovetop 3–4 minutes per side until crisp.","Whisk Greek yogurt with fresh lime juice and a pinch of salt.","Assemble bowls with microgreens, warm sweet potato, edamame, black beans, seared salmon, and a drizzle of lime yogurt."]',
    'Fast weeknight bowl with strong ingredient overlap with Pabellón and Simple Dinners.'
  ),
  (
    'protein-shake',
    'Protein Shake',
    'Protein powder · banana · peanut butter · milk · blueberries',
    '3 min',
    '1 shake',
    '/images/protein-shake.jpg',
    'linear-gradient(160deg, #f1effb 0%, #f5f3f8 55%, #eef4f9 100%)',
    '["Pour milk into the blender first, then add protein powder, banana, peanut butter, and blueberries.","Blend 30–45 seconds until thick and smooth. Add a few ice cubes if using fresh berries."]',
    ''
  ),
  (
    'yogurt-bowl',
    'Greek Yogurt Bowl',
    'Yogurt or cottage cheese · granola · fresh fruit',
    '5 min',
    '1 bowl',
    '/images/yogurt-bowl.jpg',
    'linear-gradient(160deg, #fbf4f6 0%, #f7f3ee 55%, #eef4f7 100%)',
    '["Scoop Greek yogurt or cottage cheese into a bowl.","Top with crunchy granola and any fruit you have on hand (raspberries, blueberries, or sliced banana)."]',
    'Only needs 1 base dairy and 1 fruit option to be 100% ready.'
  );

-- Seed recipe slots (supports 1-item slots AND multi-item anyOf buckets)
-- Pabellón Criollo
INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('pabellon::beef',        'pabellon-criollo', 'Shredding beef (flank, skirt, or chuck)', '1 lb', 0, 1),
  ('pabellon::onion',       'pabellon-criollo', 'Onion', '1 medium', 0, 2),
  ('pabellon::red-pepper',  'pabellon-criollo', 'Red bell pepper', '1 pepper', 0, 3),
  ('pabellon::green-onion', 'pabellon-criollo', 'Green onions', '4 stalks', 0, 4),
  ('pabellon::garlic',      'pabellon-criollo', 'Garlic', '1 bulb (7–9 cloves)', 0, 5),
  ('pabellon::tomato-paste','pabellon-criollo', 'Tomato paste', '2 tbsp', 0, 6),
  ('pabellon::black-beans', 'pabellon-criollo', 'Black beans', '1 can (15 oz)', 0, 7),
  ('pabellon::white-rice',  'pabellon-criollo', 'White rice', '1 cup dry', 0, 8),
  ('pabellon::plantains',   'pabellon-criollo', 'Ripe plantains', '2 ripe', 0, 9),
  ('pabellon::avocado',     'pabellon-criollo', 'Avocado', '1', 0, 10),
  ('pabellon::queso',       'pabellon-criollo', 'Queso llanero', '2 oz grated', 0, 11),
  ('pabellon::cilantro',    'pabellon-criollo', 'Cilantro', '1 small handful', 1, 12);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('pabellon::beef', 'flank-steak'),
  ('pabellon::beef', 'skirt-steak'),
  ('pabellon::beef', 'chuck-roast'),
  ('pabellon::onion', 'onion'),
  ('pabellon::red-pepper', 'red-pepper'),
  ('pabellon::green-onion', 'green-onion'),
  ('pabellon::garlic', 'garlic'),
  ('pabellon::tomato-paste', 'tomato-paste'),
  ('pabellon::black-beans', 'black-beans'),
  ('pabellon::white-rice', 'white-rice'),
  ('pabellon::plantains', 'plantains'),
  ('pabellon::avocado', 'avocado'),
  ('pabellon::queso', 'queso-llanero'),
  ('pabellon::cilantro', 'cilantro');

-- Bolognese Pasta
INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('bolognese::beef',       'bolognese-pasta', '80/20 ground beef', '1–1½ lb', 0, 1),
  ('bolognese::onion',      'bolognese-pasta', 'Onion', '1, pureed', 0, 2),
  ('bolognese::green-pep',  'bolognese-pasta', 'Green bell pepper', '1, pureed', 0, 3),
  ('bolognese::sweet-pep',  'bolognese-pasta', 'Red or Yellow bell pepper', '1, pureed', 0, 4),
  ('bolognese::sauce',      'bolognese-pasta', 'Tomato sauce', '1–2 cans (15 oz)', 0, 5),
  ('bolognese::pasta',      'bolognese-pasta', 'Spaghetti', '1 lb', 0, 6);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('bolognese::beef', 'ground-beef'),
  ('bolognese::onion', 'onion'),
  ('bolognese::green-pep', 'green-pepper'),
  ('bolognese::sweet-pep', 'red-pepper'),
  ('bolognese::sweet-pep', 'yellow-pepper'),
  ('bolognese::sauce', 'tomato-sauce'),
  ('bolognese::pasta', 'spaghetti');

-- Salmon Bowl
INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('salmon::salmon',       'salmon-bowl', 'Salmon fillets', '2 fillets', 0, 1),
  ('salmon::sweet-potato', 'salmon-bowl', 'Sweet potato', '1 large', 0, 2),
  ('salmon::microgreens',  'salmon-bowl', 'Microgreens', '2 handfuls', 0, 3),
  ('salmon::edamame',      'salmon-bowl', 'Edamame', '1 cup', 0, 4),
  ('salmon::black-beans',  'salmon-bowl', 'Black beans', '½ can', 0, 5),
  ('salmon::yogurt',       'salmon-bowl', 'Greek yogurt', '¼ cup', 0, 6),
  ('salmon::lime',         'salmon-bowl', 'Lime', '1', 0, 7);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('salmon::salmon', 'salmon'),
  ('salmon::sweet-potato', 'sweet-potato'),
  ('salmon::microgreens', 'microgreens'),
  ('salmon::edamame', 'edamame'),
  ('salmon::black-beans', 'black-beans'),
  ('salmon::yogurt', 'greek-yogurt'),
  ('salmon::lime', 'lime');

-- Protein Shake
INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('shake::powder',      'protein-shake', 'Protein powder', '1–2 scoops', 0, 1),
  ('shake::banana',      'protein-shake', 'Banana', '1', 0, 2),
  ('shake::pb',          'protein-shake', 'Peanut butter', '1–2 tbsp', 0, 3),
  ('shake::milk',        'protein-shake', 'Milk', '1–1½ cups', 0, 4),
  ('shake::blueberries', 'protein-shake', 'Blueberries', '½ cup', 0, 5);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('shake::powder', 'protein-powder'),
  ('shake::banana', 'banana'),
  ('shake::pb', 'peanut-butter'),
  ('shake::milk', 'milk'),
  ('shake::blueberries', 'blueberries');

-- Greek Yogurt Breakfast Bowl (flexible buckets!)
INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('yogurt::base',    'yogurt-bowl', 'Greek yogurt or Cottage cheese', '1 cup', 0, 1),
  ('yogurt::granola', 'yogurt-bowl', 'Granola', '⅓ cup', 0, 2),
  ('yogurt::fruit',   'yogurt-bowl', 'Fruit (raspberries, blueberries, or banana)', '½ cup', 0, 3);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('yogurt::base', 'greek-yogurt'),
  ('yogurt::base', 'cottage-cheese'),
  ('yogurt::granola', 'granola'),
  ('yogurt::fruit', 'raspberries'),
  ('yogurt::fruit', 'blueberries'),
  ('yogurt::fruit', 'banana');
