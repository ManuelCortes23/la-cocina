-- Merge category into labels_json (deduplicated, lowercase) so labels_json is the single taxonomy
UPDATE ingredients
SET labels_json = (
  SELECT json_group_array(val)
  FROM (
    SELECT DISTINCT lower(trim(value)) AS val
    FROM json_each(labels_json)
    WHERE trim(value) != ''
    UNION
    SELECT CASE lower(trim(category))
      WHEN 'spices' THEN 'spice'
      ELSE lower(trim(category))
    END AS val
    WHERE category IS NOT NULL AND trim(category) != ''
  )
);
