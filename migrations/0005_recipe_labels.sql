ALTER TABLE recipes ADD COLUMN labels_json TEXT NOT NULL DEFAULT '[]';

UPDATE recipes SET labels_json = '["main"]' WHERE id IN ('pabellon-criollo', 'bolognese-pasta', 'salmon-bowl');
UPDATE recipes SET labels_json = '["breakfast"]' WHERE id = 'yogurt-bowl';
UPDATE recipes SET labels_json = '["snack"]' WHERE id = 'protein-shake';
