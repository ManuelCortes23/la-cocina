ALTER TABLE ingredients ADD COLUMN labels_json TEXT NOT NULL DEFAULT '[]';

-- Backfill labels from simple_dinner_role and is_staple
UPDATE ingredients
SET labels_json = CASE
  WHEN simple_dinner_role IS NOT NULL AND is_staple = 1
    THEN json_array(simple_dinner_role, 'staple')
  WHEN simple_dinner_role IS NOT NULL
    THEN json_array(simple_dinner_role)
  WHEN is_staple = 1
    THEN json_array('staple')
  ELSE '[]'
END;
