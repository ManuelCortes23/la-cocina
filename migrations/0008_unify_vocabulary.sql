PRAGMA foreign_keys = OFF;

CREATE TABLE ingredients_new (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  stock TEXT NOT NULL DEFAULT 'need' CHECK (stock IN ('stocked', 'low', 'need')),
  is_perishable INTEGER NOT NULL DEFAULT 1,
  labels_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO ingredients_new (id, name, stock, is_perishable, labels_json, updated_at)
SELECT
  id,
  name,
  CASE stock_status
    WHEN 'have' THEN 'stocked'
    WHEN 'low' THEN 'low'
    ELSE 'need'
  END,
  is_perishable,
  labels_json,
  updated_at
FROM ingredients;

DROP TABLE ingredients;
ALTER TABLE ingredients_new RENAME TO ingredients;

PRAGMA foreign_keys = ON;
