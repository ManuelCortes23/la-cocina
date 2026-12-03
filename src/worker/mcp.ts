import {
  getKitchenState,
  runRawSql,
  saveRecipe,
  setIngredientsStock,
  type SaveRecipeInput,
  type StockUpdate,
} from './kitchen';

const SCHEMA_SUMMARY = `SQLite tables in La Cocina (Cloudflare D1):
- ingredients(id TEXT PK, name TEXT, stock TEXT 'stocked'|'low'|'need', is_perishable INT 0/1, labels_json TEXT JSON array of arbitrary lowercase labels e.g. ["produce","carb"], updated_at TEXT)
  Stock semantics: 'stocked' and 'low' both count toward recipes; 'low' and 'need' both appear in the Need list.
  Labels are pure user tags ("staple" exempts an item from Unused). Simple Dinner membership is stored explicitly in recipe_slot_ingredients under recipe_id='simple-dinner' (slots: simple-dinner::protein, simple-dinner::carb, simple-dinner::salad, simple-dinner::sauce).
- recipes(id TEXT PK, title TEXT, subtitle TEXT, time_label TEXT, servings TEXT, image_url TEXT, tint TEXT, steps_json TEXT, notes TEXT, labels_json TEXT JSON array e.g. ["main"], planned INT 0/1, created_at TEXT)
- recipe_slots(id TEXT PK, recipe_id TEXT FK, label TEXT, amount TEXT, optional INT 0/1, sort_order INT)
- recipe_slot_ingredients(slot_id TEXT FK, ingredient_id TEXT FK) -- multiple rows per slot = OR bucket (any 1 satisfies the slot)`;

const TOOLS = [
  {
    name: 'get_state',
    description:
      'Returns the full live kitchen snapshot: all recipes with completion_pct, planned, labels, and stocked/needed slots; simple_dinner readiness; and all ingredients with stock ("stocked" | "low" | "need") and used_in. TIP: When processing a grocery receipt, photo, or haul, ALWAYS call get_state first to match existing ingredient IDs before calling set_stock or adding new items.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'set_stock',
    description:
      'Set stock level for one or more ingredients ("stocked", "low", or "need"). "low" counts toward recipes AND appears alongside "need" items when shopping. When updating from a grocery receipt, match existing IDs from get_state first and set bought items to stock: "stocked".',
    inputSchema: {
      type: 'object',
      properties: {
        updates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Ingredient slug ID, e.g. flank-steak' },
              stock: {
                type: 'string',
                enum: ['stocked', 'low', 'need'],
                description: 'Stock level: stocked, low, or need',
              },
            },
            required: ['id', 'stock'],
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'save_recipe',
    description:
      'Create or update a recipe with ingredient slots. Each slot supports 1 ingredient or multiple swappable ingredients (anyOf bucket). Missing ingredient IDs are auto-created.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        time_label: { type: 'string' },
        servings: { type: 'string' },
        image_url: { type: 'string' },
        tint: { type: 'string' },
        steps: { type: 'array', items: { type: 'string' } },
        notes: { type: 'string' },
        labels: { type: 'array', items: { type: 'string' } },
        slots: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              amount: { type: 'string' },
              optional: { type: 'boolean' },
              ingredient_ids: { type: 'array', items: { type: 'string' } },
            },
            required: ['label', 'ingredient_ids'],
          },
        },
      },
      required: ['title', 'slots'],
    },
  },
  {
    name: 'run_sql',
    description: `Execute any SQLite query or mutation directly against the D1 database for full observability and ad-hoc edits.\n\n${SCHEMA_SUMMARY}`,
    inputSchema: {
      type: 'object',
      properties: {
        sql: { type: 'string', description: 'SQLite statement to execute' },
        params: {
          type: 'array',
          items: {},
          description: 'Optional positional bind parameters',
        },
      },
      required: ['sql'],
    },
  },
];

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export async function handleMcpRequest(req: Request, db: D1Database): Promise<Response> {
  if (req.method === 'GET') {
    return Response.json({
      name: 'la-cocina-mcp',
      version: '1.0.0',
      protocol: 'Streamable HTTP MCP (JSON-RPC 2.0)',
      tools: TOOLS.map((t) => t.name),
    });
  }

  let body: JsonRpcRequest;
  try {
    body = (await req.json()) as JsonRpcRequest;
  } catch {
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400 }
    );
  }

  const id = body.id ?? null;

  // Notifications have no id and expect 202 Accepted
  if (body.method?.startsWith('notifications/')) {
    return new Response(null, { status: 202 });
  }

  try {
    if (body.method === 'initialize') {
      return Response.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'la-cocina', version: '1.0.0' },
        },
      });
    }

    if (body.method === 'ping') {
      return Response.json({ jsonrpc: '2.0', id, result: {} });
    }

    if (body.method === 'tools/list') {
      return Response.json({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    }

    if (body.method === 'tools/call') {
      const name = String(body.params?.name ?? '');
      const args = (body.params?.arguments ?? {}) as Record<string, unknown>;
      let output: unknown;

      if (name === 'get_state') {
        output = await getKitchenState(db);
      } else if (name === 'set_stock') {
        const updates = (args.updates ?? []) as StockUpdate[];
        await setIngredientsStock(db, updates);
        output = { ok: true, updated: updates.length };
      } else if (name === 'save_recipe') {
        const recipeId = await saveRecipe(db, args as unknown as SaveRecipeInput);
        output = { ok: true, id: recipeId };
      } else if (name === 'run_sql') {
        const sql = String(args.sql ?? '');
        const params = Array.isArray(args.params) ? args.params : [];
        output = await runRawSql(db, sql, params);
      } else {
        return Response.json({
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        });
      }

      return Response.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        },
      });
    }

    return Response.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${body.method}` },
    });
  } catch (err) {
    return Response.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
    });
  }
}
