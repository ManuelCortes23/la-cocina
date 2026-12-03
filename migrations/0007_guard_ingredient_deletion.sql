CREATE VIEW IF NOT EXISTS required_ingredient_dependencies AS
SELECT link.ingredient_id, slot.recipe_id
FROM recipe_slot_ingredients AS link
JOIN recipe_slots AS slot ON slot.id = link.slot_id
WHERE slot.optional = 0 AND NOT EXISTS (
  SELECT 1 FROM recipe_slot_ingredients AS alternative
  WHERE alternative.slot_id = link.slot_id
    AND alternative.ingredient_id <> link.ingredient_id
);

CREATE TRIGGER IF NOT EXISTS protect_required_ingredient
BEFORE DELETE ON ingredients
WHEN EXISTS (SELECT 1 FROM required_ingredient_dependencies WHERE ingredient_id = OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'Edit the recipe first. This ingredient is the only option for a required slot.');
END;
