import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  getKitchenState,
  runRawSql,
  saveRecipe,
  setIngredientsStock,
  setRecipesPlanned,
  upsertIngredient,
  type SaveRecipeInput,
  type UpsertIngredientInput,
} from './kitchen';
import { handleMcpRequest } from './mcp';

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const app = new Hono<{ Bindings: Env }>();

app.use('/api/*', cors());
app.use('/mcp', cors());

app.get('/api/health', (c) => c.json({ ok: true, app: 'la-cocina' }));

app.get('/api/state', async (c) => {
  const state = await getKitchenState(c.env.DB);
  return c.json(state);
});

app.post('/api/ingredients/stock', async (c) => {
  const body = await c.req.json<{
    updates: Array<{ id: string; stock_status?: 'have' | 'low' | 'out'; in_stock?: boolean }>;
  }>();
  await setIngredientsStock(c.env.DB, body.updates ?? []);
  const state = await getKitchenState(c.env.DB);
  return c.json(state);
});

app.post('/api/ingredients', async (c) => {
  const body = await c.req.json<UpsertIngredientInput>();
  const id = await upsertIngredient(c.env.DB, body);
  const state = await getKitchenState(c.env.DB);
  return c.json({ id, state });
});

app.delete('/api/ingredients/:id', async (c) => {
  const id = c.req.param('id');
  const db = c.env.DB;
  const [dependencies] = await db.batch<{ title: string }>([
    db.prepare(`SELECT DISTINCT recipes.title FROM required_ingredient_dependencies AS dep
      JOIN recipes ON recipes.id = dep.recipe_id
      WHERE dep.ingredient_id = ? ORDER BY recipes.title`).bind(id),
    db.prepare(`DELETE FROM ingredients WHERE id = ? AND NOT EXISTS
      (SELECT 1 FROM required_ingredient_dependencies WHERE ingredient_id = ?)`).bind(id, id),
  ]);
  if (dependencies.results.length) {
    const titles = dependencies.results.map((row) => row.title).join(', ');
    return c.json({ error: `This is the only option for a required ingredient slot. Edit the recipe first: ${titles}.` }, 409);
  }
  const state = await getKitchenState(c.env.DB);
  return c.json(state);
});

app.post('/api/recipes/planned', async (c) => {
  const body = await c.req.json<{ updates: Array<{ id: string; planned: boolean }> }>();
  await setRecipesPlanned(c.env.DB, body.updates ?? []);
  const state = await getKitchenState(c.env.DB);
  return c.json(state);
});

app.post('/api/recipes', async (c) => {
  const body = await c.req.json<SaveRecipeInput>();
  const id = await saveRecipe(c.env.DB, body);
  const state = await getKitchenState(c.env.DB);
  return c.json({ id, state });
});

app.delete('/api/recipes/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM recipes WHERE id = ?').bind(c.req.param('id')).run();
  const state = await getKitchenState(c.env.DB);
  return c.json(state);
});

app.post('/api/sql', async (c) => {
  const body = await c.req.json<{ sql: string; params?: unknown[] }>();
  const res = await runRawSql(c.env.DB, body.sql, body.params ?? []);
  return c.json(res);
});

app.all('/mcp', (c) => handleMcpRequest(c.req.raw, c.env.DB));

// Fall through to Cloudflare Workers Static Assets (SPA)
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
