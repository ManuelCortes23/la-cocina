PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Pantry',
  in_stock INTEGER NOT NULL DEFAULT 0,
  is_staple INTEGER NOT NULL DEFAULT 0,
  is_perishable INTEGER NOT NULL DEFAULT 1,
  simple_dinner_role TEXT CHECK (simple_dinner_role IN ('protein', 'carb', 'base', 'sauce')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  time_label TEXT NOT NULL DEFAULT '',
  servings TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tint TEXT NOT NULL DEFAULT '',
  steps_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recipe_slots (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  amount TEXT NOT NULL DEFAULT '',
  optional INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recipe_slot_ingredients (
  slot_id TEXT NOT NULL REFERENCES recipe_slots(id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  PRIMARY KEY (slot_id, ingredient_id)
);

CREATE INDEX IF NOT EXISTS idx_recipe_slots_recipe ON recipe_slots(recipe_id);
CREATE INDEX IF NOT EXISTS idx_slot_ings_ing ON recipe_slot_ingredients(ingredient_id);
