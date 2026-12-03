ALTER TABLE ingredients ADD COLUMN stock_status TEXT NOT NULL DEFAULT 'out' CHECK (stock_status IN ('have', 'low', 'out'));

UPDATE ingredients
SET stock_status = CASE WHEN in_stock = 1 THEN 'have' ELSE 'out' END;
