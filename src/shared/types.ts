export type Stock = 'stocked' | 'low' | 'need';

export interface Ingredient {
  id: string;
  name: string;
  stock: Stock;
  is_perishable: boolean;
  labels: string[];
  used_in: string[];
}

export interface RecipeSlot {
  id: string;
  label: string;
  amount: string;
  optional: boolean;
  sort_order: number;
  ingredient_ids: string[];
  stocked: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  time_label: string;
  servings: string;
  image_url: string;
  tint: string;
  steps: string[];
  notes: string;
  labels: string[];
  planned: boolean;
  slots: RecipeSlot[];
  total_required: number;
  stocked_required: number;
  needed_required: number;
  completion_pct: number;
}

export interface SimpleDinnerState {
  ready: boolean;
  salads: Ingredient[];
  proteins: Ingredient[];
  carbs: Ingredient[];
  sauces: Ingredient[];
}

export interface KitchenState {
  recipes: Recipe[];
  ingredients: Ingredient[];
  simple_dinner: SimpleDinnerState;
}
