-- 1. Drop redundant 'spice' and catch-all 'pantry' labels
UPDATE ingredients
SET labels_json = COALESCE(
  (
    SELECT json_group_array(val)
    FROM (
      SELECT DISTINCT value AS val
      FROM json_each(labels_json)
      WHERE value NOT IN ('spice', 'pantry')
    )
  ),
  '[]'
);

-- 2. Model Simple Dinner directly as a recipe with anyOf slots (no magic labels!)
INSERT OR IGNORE INTO recipes (id, title, subtitle, time_label, servings, image_url, tint, steps_json, notes)
VALUES (
  'simple-dinner',
  'Simple Dinner',
  'Mix & match · Protein + Carb + Salad',
  '20 min',
  '1–2 servings',
  '',
  '',
  '[]',
  'Shown only when at least one Protein, Carb, and Salad item are in stock.'
);

INSERT OR IGNORE INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES
  ('simple-dinner::protein', 'simple-dinner', 'Protein', '', 0, 1),
  ('simple-dinner::carb',    'simple-dinner', 'Carb',    '', 0, 2),
  ('simple-dinner::salad',   'simple-dinner', 'Salad',   '', 0, 3),
  ('simple-dinner::sauce',   'simple-dinner', 'Sauce',   '', 1, 4);

INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES
  ('simple-dinner::protein', 'flank-steak'),
  ('simple-dinner::protein', 'skirt-steak'),
  ('simple-dinner::protein', 'salmon'),
  ('simple-dinner::protein', 'chicken-breast'),
  ('simple-dinner::carb',    'sweet-potato'),
  ('simple-dinner::carb',    'white-rice'),
  ('simple-dinner::carb',    'spaghetti'),
  ('simple-dinner::salad',   'salad-greens'),
  ('simple-dinner::salad',   'microgreens'),
  ('simple-dinner::salad',   'cucumber'),
  ('simple-dinner::salad',   'tomato'),
  ('simple-dinner::salad',   'avocado'),
  ('simple-dinner::sauce',   'pesto'),
  ('simple-dinner::sauce',   'tomato-sauce');
