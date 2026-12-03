import type {
  Ingredient,
  KitchenState,
  Recipe,
  RecipeSlot,
  StockStatus,
} from '../shared/types';

interface IngredientRow {
  id: string;
  name: string;
  in_stock: number;
  stock_status: StockStatus;
  is_perishable: number;
  labels_json: string;
}

interface RecipeRow {
  id: string;
  title: string;
  subtitle: string;
  time_label: string;
  servings: string;
  image_url: string;
  tint: string;
  steps_json: string;
  notes: string;
  labels_json: string;
  planned: number;
}

interface SlotRow {
  id: string;
  recipe_id: string;
  label: string;
  amount: string;
  optional: number;
  sort_order: number;
}

interface SlotIngRow {
  slot_id: string;
  ingredient_id: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export async function getKitchenState(db: D1Database): Promise<KitchenState> {
  const [ingRes, recRes, slotRes, linkRes] = await db.batch([
    db.prepare('SELECT id, name, in_stock, stock_status, is_perishable, labels_json FROM ingredients ORDER BY name ASC'),
    db.prepare('SELECT id, title, subtitle, time_label, servings, image_url, tint, steps_json, notes, labels_json, planned FROM recipes ORDER BY title ASC'),
    db.prepare('SELECT id, recipe_id, label, amount, optional, sort_order FROM recipe_slots ORDER BY sort_order ASC, id ASC'),
    db.prepare('SELECT slot_id, ingredient_id FROM recipe_slot_ingredients'),
  ]);

  const ingRows = (ingRes.results ?? []) as IngredientRow[];
  const recRows = (recRes.results ?? []) as RecipeRow[];
  const slotRows = (slotRes.results ?? []) as SlotRow[];
  const linkRows = (linkRes.results ?? []) as SlotIngRow[];

  const stockMap = new Map<string, boolean>();
  for (const row of ingRows) {
    const status: StockStatus =
      row.stock_status === 'have' || row.stock_status === 'low' || row.stock_status === 'out'
        ? row.stock_status
        : row.in_stock
          ? 'have'
          : 'out';
    stockMap.set(row.id, status !== 'out');
  }

  const slotIngs = new Map<string, string[]>();
  for (const link of linkRows) {
    const arr = slotIngs.get(link.slot_id) ?? [];
    arr.push(link.ingredient_id);
    slotIngs.set(link.slot_id, arr);
  }

  const slotsByRecipe = new Map<string, RecipeSlot[]>();
  const ingUsedIn = new Map<string, Set<string>>();
  const recipeTitleMap = new Map(recRows.map((r) => [r.id, r.title]));

  for (const s of slotRows) {
    const ids = slotIngs.get(s.id) ?? [];
    const satisfied = ids.some((id) => stockMap.get(id) === true);
    const slot: RecipeSlot = {
      id: s.id,
      label: s.label,
      amount: s.amount,
      optional: Boolean(s.optional),
      sort_order: s.sort_order,
      ingredient_ids: ids,
      satisfied,
    };
    const arr = slotsByRecipe.get(s.recipe_id) ?? [];
    arr.push(slot);
    slotsByRecipe.set(s.recipe_id, arr);

    const recTitle = recipeTitleMap.get(s.recipe_id);
    if (recTitle) {
      for (const ingId of ids) {
        const set = ingUsedIn.get(ingId) ?? new Set<string>();
        set.add(recTitle);
        ingUsedIn.set(ingId, set);
      }
    }
  }

  const ingredients: Ingredient[] = ingRows.map((row) => {
    let labels: string[] = [];
    try {
      const parsed = JSON.parse(row.labels_json);
      if (Array.isArray(parsed)) labels = parsed.map((x) => String(x).toLowerCase().trim()).filter(Boolean);
    } catch {
      labels = [];
    }

    const stock_status: StockStatus =
      row.stock_status === 'have' || row.stock_status === 'low' || row.stock_status === 'out'
        ? row.stock_status
        : row.in_stock
          ? 'have'
          : 'out';

    return {
      id: row.id,
      name: row.name,
      in_stock: stock_status !== 'out',
      stock_status,
      is_perishable: Boolean(row.is_perishable),
      labels,
      used_in: Array.from(ingUsedIn.get(row.id) ?? []),
    };
  });

  const ingById = new Map(ingredients.map((i) => [i.id, i]));

  const recipes: Recipe[] = recRows
    .filter((row) => row.id !== 'simple-dinner')
    .map((row) => {
      const slots = slotsByRecipe.get(row.id) ?? [];
      const required = slots.filter((s) => !s.optional);
      const total_required = required.length;
      const have_required = required.filter((s) => s.satisfied).length;
      const missing_required = total_required - have_required;
      const completion_pct = total_required === 0 ? 100 : Math.round((have_required / total_required) * 100);

      let steps: string[] = [];
      try {
        const parsed = JSON.parse(row.steps_json);
        if (Array.isArray(parsed)) steps = parsed.map(String);
      } catch {
        steps = [];
      }

      let labels: string[] = [];
      try {
        const parsed = JSON.parse(row.labels_json);
        if (Array.isArray(parsed)) labels = parsed.map((x) => String(x).toLowerCase().trim()).filter(Boolean);
      } catch {
        labels = [];
      }

      return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        time_label: row.time_label,
        servings: row.servings,
        image_url: row.image_url,
        tint: row.tint,
        steps,
        notes: row.notes,
        labels,
        planned: Boolean(row.planned),
        slots,
        total_required,
        have_required,
        missing_required,
        completion_pct,
      };
    });

  const sdSlots = slotsByRecipe.get('simple-dinner') ?? [];
  const stockedInSlot = (slotId: string) =>
    (sdSlots.find((s) => s.id === slotId)?.ingredient_ids ?? [])
      .map((id) => ingById.get(id))
      .filter((i): i is Ingredient => Boolean(i && i.in_stock));

  const proteins = stockedInSlot('simple-dinner::protein');
  const carbs = stockedInSlot('simple-dinner::carb');
  const bases = stockedInSlot('simple-dinner::salad');
  const sauces = stockedInSlot('simple-dinner::sauce');

  return {
    recipes,
    ingredients,
    simple_dinner: {
      ready: bases.length > 0 && proteins.length > 0 && carbs.length > 0,
      bases,
      proteins,
      carbs,
      sauces,
    },
  };
}

export interface StockUpdate {
  id: string;
  stock_status?: StockStatus;
  in_stock?: boolean;
}

export async function setIngredientsStock(
  db: D1Database,
  updates: StockUpdate[]
): Promise<void> {
  if (!updates.length) return;
  const stmts = updates.map((u) => {
    const status: StockStatus =
      u.stock_status === 'have' || u.stock_status === 'low' || u.stock_status === 'out'
        ? u.stock_status
        : u.in_stock
          ? 'have'
          : 'out';
    const inStock = status === 'out' ? 0 : 1;
    return db
      .prepare("UPDATE ingredients SET stock_status = ?, in_stock = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(status, inStock, u.id);
  });
  await db.batch(stmts);
}

export async function setRecipesPlanned(
  db: D1Database,
  updates: Array<{ id: string; planned: boolean }>
): Promise<void> {
  if (!updates.length) return;
  const stmts = updates.map((u) =>
    db
      .prepare('UPDATE recipes SET planned = ? WHERE id = ?')
      .bind(u.planned ? 1 : 0, u.id)
  );
  await db.batch(stmts);
}

export interface UpsertIngredientInput {
  id?: string;
  name: string;
  in_stock?: boolean;
  stock_status?: StockStatus;
  is_perishable?: boolean;
  labels?: string[];
}

export async function upsertIngredient(
  db: D1Database,
  input: UpsertIngredientInput
): Promise<string> {
  const id = input.id?.trim() || slugify(input.name);
  const labels = Array.from(
    new Set((input.labels ?? []).map((l) => l.toLowerCase().trim()).filter(Boolean))
  );
  const status: StockStatus =
    input.stock_status === 'have' || input.stock_status === 'low' || input.stock_status === 'out'
      ? input.stock_status
      : input.in_stock === false
        ? 'out'
        : 'have';
  const inStock = status === 'out' ? 0 : 1;
  await db
    .prepare(
      `INSERT INTO ingredients (id, name, in_stock, stock_status, is_perishable, labels_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         in_stock = excluded.in_stock,
         stock_status = excluded.stock_status,
         is_perishable = excluded.is_perishable,
         labels_json = excluded.labels_json,
         updated_at = datetime('now')`
    )
    .bind(
      id,
      input.name.trim(),
      inStock,
      status,
      input.is_perishable === false ? 0 : 1,
      JSON.stringify(labels)
    )
    .run();
  return id;
}

export interface SaveRecipeInput {
  id?: string;
  title: string;
  subtitle?: string;
  time_label?: string;
  servings?: string;
  image_url?: string;
  tint?: string;
  steps?: string[];
  notes?: string;
  labels?: string[];
  slots: Array<{
    label: string;
    amount?: string;
    optional?: boolean;
    ingredient_ids: string[];
  }>;
}

export async function saveRecipe(db: D1Database, input: SaveRecipeInput): Promise<string> {
  const id = input.id?.trim() || slugify(input.title);
  const labels = Array.from(
    new Set((input.labels ?? []).map((l) => l.toLowerCase().trim()).filter(Boolean))
  );
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO recipes (id, title, subtitle, time_label, servings, image_url, tint, steps_json, notes, labels_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           subtitle = excluded.subtitle,
           time_label = excluded.time_label,
           servings = excluded.servings,
           image_url = excluded.image_url,
           tint = excluded.tint,
           steps_json = excluded.steps_json,
           notes = excluded.notes,
           labels_json = excluded.labels_json`
      )
      .bind(
        id,
        input.title.trim(),
        input.subtitle ?? '',
        input.time_label ?? '',
        input.servings ?? '',
        input.image_url ?? '',
        input.tint ?? 'linear-gradient(160deg, #f8f4ee 0%, #f5f3f0 55%, #eef3f5 100%)',
        JSON.stringify(input.steps ?? []),
        input.notes ?? '',
        JSON.stringify(labels)
      ),
    db.prepare('DELETE FROM recipe_slots WHERE recipe_id = ?').bind(id),
  ];

  input.slots.forEach((slot, idx) => {
    const slotId = `${id}::${idx + 1}-${slugify(slot.label)}`;
    stmts.push(
      db
        .prepare(
          'INSERT INTO recipe_slots (id, recipe_id, label, amount, optional, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(slotId, id, slot.label, slot.amount ?? '', slot.optional ? 1 : 0, idx + 1)
    );
    for (const ingId of slot.ingredient_ids) {
      // Ensure ingredient exists if referenced by a new recipe
      stmts.push(
        db
          .prepare('INSERT OR IGNORE INTO ingredients (id, name, category, in_stock) VALUES (?, ?, ?, 0)')
          .bind(ingId, ingId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), 'Pantry')
      );
      stmts.push(
        db
          .prepare('INSERT OR IGNORE INTO recipe_slot_ingredients (slot_id, ingredient_id) VALUES (?, ?)')
          .bind(slotId, ingId)
      );
    }
  });

  await db.batch(stmts);
  return id;
}

export async function runRawSql(db: D1Database, sql: string, params: unknown[] = []) {
  const stmt = db.prepare(sql).bind(...params);
  const res = await stmt.all();
  return {
    success: res.success,
    results: res.results,
    meta: res.meta,
  };
}
