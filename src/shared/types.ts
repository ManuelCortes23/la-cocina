export type SimpleDinnerRole = 'protein' | 'carb' | 'base' | 'sauce' | null;

export interface Ingredient {
  id: string;
  name: string;
  category: string;
  in_stock: boolean;
  is_staple: boolean;
  is_perishable: boolean;
  simple_dinner_role: SimpleDinnerRole;
  used_in: string[];
}

export interface RecipeSlot {
  id: string;
  label: string;
  amount: string;
  optional: boolean;
  sort_order: number;
  ingredient_ids: string[];
  satisfied: boolean;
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
  slots: RecipeSlot[];
  total_required: number;
  have_required: number;
  missing_required: number;
  completion_pct: number;
}

export interface SimpleDinnerState {
  ready: boolean;
  bases: Ingredient[];
  proteins: Ingredient[];
  carbs: Ingredient[];
  sauces: Ingredient[];
}

export interface KitchenState {
  recipes: Recipe[];
  ingredients: Ingredient[];
  simple_dinner: SimpleDinnerState;
}
