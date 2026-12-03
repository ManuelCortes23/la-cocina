import type { KitchenState, StockStatus } from './shared/types';

export async function fetchKitchenState(): Promise<KitchenState> {
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error(`Failed to load kitchen state (${res.status})`);
  return res.json();
}

export async function updateStock(
  updates: Array<{ id: string; stock_status: StockStatus }>
): Promise<KitchenState> {
  const res = await fetch('/api/ingredients/stock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ updates }),
  });
  if (!res.ok) throw new Error(`Failed to update stock (${res.status})`);
  return res.json();
}

export async function updatePlanned(
  updates: Array<{ id: string; planned: boolean }>
): Promise<KitchenState> {
  const res = await fetch('/api/recipes/planned', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ updates }),
  });
  if (!res.ok) throw new Error(`Failed to update planned recipes (${res.status})`);
  return res.json();
}

export async function createIngredient(input: {
  name: string;
  in_stock?: boolean;
  labels?: string[];
}): Promise<KitchenState> {
  const res = await fetch('/api/ingredients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`Failed to add ingredient (${res.status})`);
  const data = (await res.json()) as { state: KitchenState };
  return data.state;
}

export async function deleteIngredient(id: string): Promise<KitchenState> {
  const res = await fetch(`/api/ingredients/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.status === 409) {
    const body = (await res.json()) as { error: string };
    throw new Error(body.error);
  }
  if (!res.ok) throw new Error(`Failed to delete ingredient (${res.status})`);
  return res.json();
}
