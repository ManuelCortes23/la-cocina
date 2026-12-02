# La Cocina · Manuel's Kitchen

A minimal, mobile-first personal kitchen app on **Cloudflare Workers + D1 (SQLite)** with a built-in **MCP** endpoint and REST API so agents (ChatGPT, Antigravity, Claude, Codex) can read and modify everything directly.

## Features
- **Recipes tab:** Editorial glass cards with photos, live completion %, `All · Recipes · Simple Dinners` filter, `anyOf` swappable ingredient buckets, and 1-tap **"I Cooked This"** perishable depletion.
- **Simple Dinners:** Driven by `simple_dinner_role` (`base` | `protein` | `carb` | `sauce`) on `ingredients`—only appears when 100% ready.
- **Ingredients tab:** Binary `Have / Out` toggles, `Smart View` (highest-impact items to buy first + unused pantry items), `By Category`, `Shopping`, `Have`, `Unused`, plus Staples toggle and instant search/add.
- **Open MCP endpoint (`/mcp`):** 4 simple Streamable HTTP JSON-RPC tools:
  - `get_state` — full live kitchen snapshot
  - `set_stock` — batch toggle `in_stock`
  - `save_recipe` — create/update recipe with `anyOf` buckets
  - `run_sql` — direct SQLite query/mutation against D1

## Commands
```bash
npm run db:migrate:local   # init + seed local D1
npm run dev:api            # Worker + local D1 on :8787
npm run dev:web            # Vite dev server on :5173
npm run deploy             # build + deploy to Cloudflare Workers
```
