import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChefHat, Plus, Search, Sparkles, Utensils } from 'lucide-react';
import { createIngredient, deleteIngredient, fetchKitchenState, updatePlanned, updateStock } from './api';
import type { Ingredient, KitchenState, Recipe, RecipeSlot, Stock } from './shared/types';

type Tab = 'recipes' | 'ingredients';
type SortMode = 'percent' | 'needed';
type IngView = 'need' | 'stocked';

const AURAS = {
  recipes: {
    a: 'radial-gradient(circle, rgba(253, 186, 116, 0.56) 0%, rgba(254, 215, 170, 0) 70%)',
    b: 'radial-gradient(circle, rgba(251, 182, 206, 0.42) 0%, rgba(251, 182, 206, 0) 70%)',
    c: 'radial-gradient(circle, rgba(167, 243, 208, 0.48) 0%, rgba(167, 243, 208, 0) 70%)',
  },
  ingredients: {
    a: 'radial-gradient(circle, rgba(134, 239, 172, 0.50) 0%, rgba(134, 239, 172, 0) 70%)',
    b: 'radial-gradient(circle, rgba(147, 197, 253, 0.44) 0%, rgba(147, 197, 253, 0) 70%)',
    c: 'radial-gradient(circle, rgba(253, 224, 71, 0.34) 0%, rgba(253, 224, 71, 0) 70%)',
  },
};

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#1c1917]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#57534e]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function App() {
  const [data, setData] = useState<KitchenState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>('recipes');
  const [recipeFilter, setRecipeFilter] = useState<string>('main');
  const [sortMode, setSortMode] = useState<SortMode>('percent');
  const [ingView, setIngView] = useState<IngView>('need');
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [pickedProtein, setPickedProtein] = useState<string | null>(null);
  const [pickedCarb, setPickedCarb] = useState<string | null>(null);

  const [openRecipeId, setOpenRecipeId] = useState<string | null>(null);
  const [depleteOpen, setDepleteOpen] = useState(false);
  const [depleteSelection, setDepleteSelection] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchKitchenState()
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load');
        setLoading(false);
      });
  }, []);

  // Keep phone screen awake while a recipe sheet is open
  useEffect(() => {
    if (!openRecipeId || !('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let active = true;
    navigator.wakeLock
      .request('screen')
      .then((s) => {
        if (active) sentinel = s;
        else s.release().catch(() => {});
      })
      .catch(() => {});
    return () => {
      active = false;
      sentinel?.release().catch(() => {});
    };
  }, [openRecipeId]);

  const ingMap = useMemo(() => {
    const m = new Map<string, Ingredient>();
    for (const i of data?.ingredients ?? []) m.set(i.id, i);
    return m;
  }, [data]);

  const openRecipe = useMemo(
    () => data?.recipes.find((r) => r.id === openRecipeId) ?? null,
    [data, openRecipeId]
  );

  const recipeLabels = useMemo(() => {
    const order = ['main', 'breakfast', 'snack'];
    const found = new Set<string>();
    for (const r of data?.recipes ?? []) {
      for (const l of r.labels) found.add(l);
    }
    const ordered = order.filter((l) => found.has(l));
    for (const l of found) if (!ordered.includes(l)) ordered.push(l);
    return ordered;
  }, [data]);

  const sortedRecipes = useMemo(() => {
    if (!data) return [];
    const filtered =
      recipeFilter === 'all' || recipeFilter === 'simple'
        ? data.recipes
        : data.recipes.filter((r) => r.labels.includes(recipeFilter));
    return [...filtered].sort((a, b) => {
      if (sortMode === 'needed') {
        if (a.needed_count !== b.needed_count) return a.needed_count - b.needed_count;
        return b.completion_pct - a.completion_pct;
      }
      if (b.completion_pct !== a.completion_pct) return b.completion_pct - a.completion_pct;
      return a.needed_count - b.needed_count;
    });
  }, [data, recipeFilter, sortMode]);

  async function handleToggleStock(id: string, mode: 'buy' | 'cycle' = 'cycle') {
    const item = ingMap.get(id);
    if (!item || !data) return;

    const nextStock: Stock =
      mode === 'buy'
        ? 'stocked'
        : item.stock === 'stocked'
          ? 'low'
          : item.stock === 'low'
            ? 'need'
            : 'stocked';

    setData({
      ...data,
      ingredients: data.ingredients.map((i) =>
        i.id === id ? { ...i, stock: nextStock } : i
      ),
    });

    try {
      const fresh = await updateStock([{ id, stock: nextStock }]);
      setData(fresh);
    } catch {
      const fresh = await fetchKitchenState().catch(() => null);
      if (fresh) setData(fresh);
    }
  }

  async function handleDeleteIngredient(item: Ingredient) {
    if (!window.confirm(`Delete ${item.name} from La Cocina?`)) return;
    setSaving(true);
    try {
      setData(await deleteIngredient(item.id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete ingredient.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePlanned(id: string) {
    if (!data) return;
    const rec = data.recipes.find((r) => r.id === id);
    if (!rec) return;
    const nextVal = !rec.planned;

    setData({
      ...data,
      recipes: data.recipes.map((r) => (r.id === id ? { ...r, planned: nextVal } : r)),
    });

    try {
      const fresh = await updatePlanned([{ id, planned: nextVal }]);
      setData(fresh);
    } catch {
      const fresh = await fetchKitchenState().catch(() => null);
      if (fresh) setData(fresh);
    }
  }

  async function handleClearPlanned() {
    if (!data) return;
    const planned = data.recipes.filter((r) => r.planned);
    if (!planned.length) return;

    setData({
      ...data,
      recipes: data.recipes.map((r) => ({ ...r, planned: false })),
    });

    try {
      const fresh = await updatePlanned(planned.map((r) => ({ id: r.id, planned: false })));
      setData(fresh);
    } catch {
      const fresh = await fetchKitchenState().catch(() => null);
      if (fresh) setData(fresh);
    }
  }

  async function handleAddIngredient(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = search.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const fresh = await createIngredient({ name: trimmed, stock: 'stocked' });
      setData(fresh);
      setSearch('');
    } finally {
      setSaving(false);
    }
  }

  function startMarkCooked(recipe: Recipe) {
    const preselected: Record<string, boolean> = {};
    for (const slot of recipe.slots) {
      for (const ingId of slot.ingredient_ids) {
        const ing = ingMap.get(ingId);
        if (ing && ing.stock !== 'need' && ing.is_perishable && !ing.labels.includes('staple')) {
          preselected[ing.id] = true;
        }
      }
    }
    setDepleteSelection(preselected);
    setDepleteOpen(true);
  }

  async function confirmMarkCooked() {
    const updates = Object.entries(depleteSelection)
      .filter(([, shouldDeplete]) => shouldDeplete)
      .map(([id]) => ({ id, stock: 'need' as const }));

    setSaving(true);
    try {
      if (updates.length) {
        const fresh = await updateStock(updates);
        setData(fresh);
      }
      setDepleteOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const aura = tab === 'recipes' ? AURAS.recipes : AURAS.ingredients;

  const readyTotal = useMemo(() => {
    if (!data) return 0;
    return (
      data.recipes.filter((r) => r.completion_pct === 100).length +
      (data.simple_dinner.ready ? 1 : 0)
    );
  }, [data]);

  const unusedStockedCount = useMemo(() => {
    if (!data) return 0;
    return data.ingredients.filter(
      (i) => i.stock !== 'need' && !i.labels.includes('staple') && i.used_in.length === 0
    ).length;
  }, [data]);

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden">
      {/* Ambient Drifting Silk Wave Canvas */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div
          className="blob-a absolute -top-24 -left-20 w-[26rem] h-[26rem] rounded-full blur-3xl opacity-80"
          style={{ background: aura.a }}
        />
        <div
          className="blob-b absolute top-44 -right-28 w-[30rem] h-[30rem] rounded-full blur-3xl opacity-75"
          style={{ background: aura.b }}
        />
        <div
          className="blob-c absolute -bottom-24 left-8 w-[26rem] h-[26rem] rounded-full blur-3xl opacity-75"
          style={{ background: aura.c }}
        />
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.24]"
          viewBox="0 0 800 1000"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d="M-80 180 C 180 110, 420 270, 880 170" stroke="white" strokeWidth="1.6" />
          <path d="M-80 250 C 220 330, 480 160, 880 265" stroke="white" strokeWidth="1.2" />
          <path d="M-80 560 C 240 480, 520 640, 880 545" stroke="white" strokeWidth="1.5" />
          <path d="M-80 640 C 260 720, 500 560, 880 650" stroke="white" strokeWidth="1.1" />
          <path d="M-80 820 C 220 760, 560 880, 880 800" stroke="white" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Main Content Container */}
      <main className="relative z-10 max-w-lg mx-auto px-5 pt-7 pb-32 min-h-screen">
        {loading && (
          <div className="pt-28 text-center space-y-2">
            <div className="text-sm font-semibold text-[#1c1917]">Loading La Cocina...</div>
            <div className="text-xs text-[#78716c]">Checking what's in your kitchen</div>
          </div>
        )}

        {error && (
          <div className="glass-card rounded-[26px] p-5 mt-12 text-center space-y-2">
            <div className="text-sm font-semibold text-red-700">Couldn't load kitchen</div>
            <div className="text-xs text-[#57534e]">{error}</div>
          </div>
        )}

        {data && tab === 'recipes' && (
          <div className="space-y-4">
            {/* Header */}
            <header className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#78716c]">La Cocina · Manuel's Kitchen</p>
                  <h1 className="text-[28px] font-bold tracking-tight text-[#1c1917] leading-tight">
                    What to Cook
                  </h1>
                </div>
                <button
                  onClick={() => setSortMode((s) => (s === 'percent' ? 'needed' : 'percent'))}
                  className="glass-pill px-3.5 py-1.5 rounded-full text-xs font-medium text-[#57534e] hover:text-[#1c1917] transition shrink-0"
                >
                  {sortMode === 'percent' ? '% Ready ↓' : 'Needed ↑'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'All' },
                  ...recipeLabels.map((l) => ({
                    id: l,
                    label: l.charAt(0).toUpperCase() + l.slice(1),
                  })),
                  { id: 'simple', label: 'Simple' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    onClick={() => setRecipeFilter(pill.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                      recipeFilter === pill.id
                        ? 'bg-[#1c1917] text-white shadow-sm'
                        : 'glass-pill text-[#57534e]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </header>

            {/* Simple Dinner Card (shown on All, Main, or Simple) */}
            {(recipeFilter === 'all' || recipeFilter === 'main' || recipeFilter === 'simple') && (
              <SimpleDinnerCard
                state={data.simple_dinner}
                showEmpty={recipeFilter === 'simple'}
                pickedProtein={pickedProtein}
                pickedCarb={pickedCarb}
                onPickProtein={setPickedProtein}
                onPickCarb={setPickedCarb}
              />
            )}

            {/* Editorial Stack Recipe Cards */}
            {recipeFilter !== 'simple' && (
              <div className="space-y-4">
                {sortedRecipes.map((r) => {
                  const ready = r.completion_pct === 100;
                  return (
                    <button
                      key={r.id}
                      onClick={() => {
                        setOpenRecipeId(r.id);
                        setDepleteOpen(false);
                      }}
                      className="group w-full text-left glass-card rounded-[30px] overflow-hidden block"
                    >
                      <div className="h-52 w-full relative overflow-hidden bg-stone-200/60">
                        {r.image_url ? (
                          <img
                            src={r.image_url}
                            alt={r.title}
                            className="photo-zoom w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-400">
                            <Utensils className="w-8 h-8" />
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {r.labels.map((l) => (
                              <span
                                key={l}
                                className="px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-white/80 text-[#1c1917] backdrop-blur-md"
                              >
                                {l}
                              </span>
                            ))}
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md shadow-sm shrink-0 ${
                              ready
                                ? 'bg-[#16a34a]/92 text-white'
                                : 'bg-black/55 text-white'
                            }`}
                          >
                            {ready
                              ? '100% Ready'
                              : `${r.completion_pct}% · Need ${r.needed_count}`}
                          </span>
                        </div>
                        <div className="absolute bottom-3.5 left-4 right-4 text-white">
                          <div className="text-xl font-bold tracking-tight leading-snug drop-shadow-sm">
                            {r.title}
                          </div>
                          <div className="text-xs text-white/85 mt-0.5">
                            {[r.time_label, r.servings].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-[#57534e] truncate">{r.subtitle}</span>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            ready ? 'text-[#15803d]' : 'text-[#1c1917]'
                          }`}
                        >
                          {r.stocked_count}/{r.total_count}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {data && tab === 'ingredients' && (
          <IngredientsView
            ingredients={data.ingredients}
            recipes={data.recipes}
            ingMap={ingMap}
            ingView={ingView}
            setIngView={setIngView}
            selectedLabel={selectedLabel}
            setSelectedLabel={setSelectedLabel}
            search={search}
            setSearch={setSearch}
            saving={saving}
            onToggle={handleToggleStock}
            onDelete={handleDeleteIngredient}
            onTogglePlanned={handleTogglePlanned}
            onClearPlanned={handleClearPlanned}
            onAdd={handleAddIngredient}
          />
        )}
      </main>

      {/* Floating Frosted Bottom Dock */}
      <div className="fixed bottom-5 inset-x-0 flex justify-center pointer-events-none z-20 px-5">
        <nav className="pointer-events-auto glass-dock flex items-center gap-1 p-1.5 rounded-full">
          <button
            onClick={() => setTab('recipes')}
            className={`px-5 py-2.5 rounded-full text-xs font-semibold tracking-tight transition-all duration-300 ${
              tab === 'recipes' ? 'bg-[#1c1917] text-white shadow-sm' : 'text-[#57534e]'
            }`}
          >
            Recipes <span className="opacity-70 ml-1">{readyTotal} ready</span>
          </button>
          <button
            onClick={() => setTab('ingredients')}
            className={`px-5 py-2.5 rounded-full text-xs font-semibold tracking-tight transition-all duration-300 ${
              tab === 'ingredients' ? 'bg-[#1c1917] text-white shadow-sm' : 'text-[#57534e]'
            }`}
          >
            Ingredients
            {unusedStockedCount > 0 && (
              <span className="opacity-70 ml-1">· {unusedStockedCount}</span>
            )}
          </button>
        </nav>
      </div>

      {/* Full-Screen Dish-Tinted Recipe Sheet */}
      {openRecipe && (
        <div
          className="fixed inset-0 z-40 overflow-y-auto"
          style={{
            background:
              openRecipe.tint ||
              'linear-gradient(160deg, #f8f4ee 0%, #f5f3f0 55%, #eef3f5 100%)',
          }}
        >
          <div className="sheet-enter max-w-lg mx-auto min-h-screen flex flex-col pb-14">
            <div className="h-64 sm:h-72 relative shrink-0 overflow-hidden sm:rounded-b-[34px]">
              {openRecipe.image_url && (
                <img
                  src={openRecipe.image_url}
                  alt={openRecipe.title}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/68 via-black/12 to-black/28" />
              <div className="absolute top-5 left-4 right-4 flex items-center justify-between">
                <button
                  onClick={() => {
                    setOpenRecipeId(null);
                    setDepleteOpen(false);
                  }}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/85 text-[#1c1917] backdrop-blur-md shadow flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <span
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md ${
                    openRecipe.completion_pct === 100
                      ? 'bg-[#16a34a]/92 text-white'
                      : 'bg-black/60 text-white'
                  }`}
                >
                  {openRecipe.completion_pct}% · {openRecipe.stocked_count}/
                  {openRecipe.total_count}
                </span>
              </div>
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <h2 className="text-2xl font-bold tracking-tight leading-snug">
                  {openRecipe.title}
                </h2>
                <p className="text-xs text-white/85 mt-0.5">
                  {[openRecipe.time_label, openRecipe.servings].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>

            <div className="px-5 py-5 space-y-5 flex-1">
              {/* Missing slots */}
              {(() => {
                const needSlots = openRecipe.slots.filter((s) => !s.stocked);
                const stockedSlots = openRecipe.slots.filter((s) => s.stocked);
                return (
                  <>
                    {needSlots.length > 0 ? (
                      <section className="space-y-2">
                        <div className="px-1 text-xs font-semibold uppercase tracking-wider text-[#b45309]">
                          Need ({needSlots.length}) · tap if you bought it
                        </div>
                        <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden">
                          {needSlots.map((slot) => (
                            <SlotRow
                              key={slot.id}
                              slot={slot}
                              ingMap={ingMap}
                              onToggle={handleToggleStock}
                            />
                          ))}
                        </div>
                      </section>
                    ) : (
                      <div className="glass-card rounded-[22px] px-4 py-3 text-xs font-semibold text-[#15803d] flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>You have every ingredient to cook this right now.</span>
                      </div>
                    )}

                    {stockedSlots.length > 0 && (
                      <section className="space-y-2">
                        <div className="px-1 text-xs font-semibold uppercase tracking-wider text-[#78716c]">
                          Stocked ({stockedSlots.length})
                        </div>
                        <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden opacity-90">
                          {stockedSlots.map((slot) => (
                            <SlotRow
                              key={slot.id}
                              slot={slot}
                              ingMap={ingMap}
                              onToggle={handleToggleStock}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                );
              })()}

              {/* Steps */}
              <section className="space-y-2.5">
                <div className="px-1 text-xs font-semibold uppercase tracking-wider text-[#78716c]">
                  Steps
                </div>
                <div className="glass-card rounded-[26px] p-4 space-y-4">
                  {openRecipe.steps.map((step, i) => {
                    const nlIdx = step.indexOf('\n');
                    const heading = nlIdx > -1 ? step.slice(0, nlIdx) : null;
                    const body = nlIdx > -1 ? step.slice(nlIdx + 1) : step;
                    return (
                      <div key={i} className="flex items-start gap-3 text-sm leading-relaxed">
                        <span className="w-5 h-5 rounded-full bg-[#1c1917]/8 text-[#57534e] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          {heading && (
                            <div className="font-semibold text-[#1c1917] tracking-tight">
                              {heading}
                            </div>
                          )}
                          <div className="text-[#44403c]">{renderInlineMarkdown(body)}</div>
                        </div>
                      </div>
                    );
                  })}
                  {openRecipe.notes && (
                    <p className="pt-2 border-t hairline text-xs text-[#6b6661] leading-relaxed">
                      {openRecipe.notes}
                    </p>
                  )}
                </div>
              </section>

              {/* 1-Tap "Mark Cooked" Perishable Depletion */}
              <section className="pt-1">
                {!depleteOpen ? (
                  <button
                    onClick={() => startMarkCooked(openRecipe)}
                    className="w-full py-3.5 rounded-full bg-[#1c1917] text-white text-xs font-semibold tracking-tight shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition"
                  >
                    <ChefHat className="w-4 h-4" /> I Cooked This — Update Pantry
                  </button>
                ) : (
                  <div className="glass-card rounded-[26px] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#1c1917]">
                        Mark used-up perishables as Need?
                      </span>
                      <button
                        onClick={() => setDepleteOpen(false)}
                        className="text-xs text-[#78716c]"
                      >
                        Cancel
                      </button>
                    </div>
                    {Object.keys(depleteSelection).length === 0 ? (
                      <p className="text-xs text-[#78716c]">
                        No stocked perishables to deplete for this recipe.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(depleteSelection).map(([id, checked]) => {
                          const ing = ingMap.get(id);
                          if (!ing) return null;
                          return (
                            <button
                              key={id}
                              onClick={() =>
                                setDepleteSelection((prev) => ({
                                  ...prev,
                                  [id]: !prev[id],
                                }))
                              }
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                                checked
                                  ? 'bg-[#b45309]/15 text-[#b45309]'
                                  : 'bg-[#1c1917]/6 text-[#78716c]'
                              }`}
                            >
                              {checked ? 'Need: ' : 'Keep: '}
                              {ing.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button
                      disabled={saving}
                      onClick={confirmMarkCooked}
                      className="w-full py-2.5 rounded-full bg-[#1c1917] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {saving ? 'Updating...' : 'Confirm Pantry Update'}
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SimpleDinnerCard({
  state,
  showEmpty,
  pickedProtein,
  pickedCarb,
  onPickProtein,
  onPickCarb,
}: {
  state: KitchenState['simple_dinner'];
  showEmpty: boolean;
  pickedProtein: string | null;
  pickedCarb: string | null;
  onPickProtein: (id: string) => void;
  onPickCarb: (id: string) => void;
}) {
  if (!state.ready) {
    if (!showEmpty) return null;
    return (
      <div className="glass-card rounded-[28px] p-5 text-center space-y-1.5">
        <div className="text-sm font-semibold text-[#1c1917]">No Simple Dinner Ready</div>
        <p className="text-xs text-[#6b6661] leading-relaxed">
          Simple dinners appear automatically once you have at least two Salad items, one Protein,
          and one Carb stocked.
        </p>
      </div>
    );
  }

  const activeProtein = state.proteins.find((p) => p.id === pickedProtein) ?? state.proteins[0];
  const activeCarb = state.carbs.find((c) => c.id === pickedCarb) ?? state.carbs[0];
  const hasPesto = state.sauces.some((s) => s.id === 'pesto');

  return (
    <div className="glass-card rounded-[28px] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#15803d] flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Simple Dinner · Ready
          </span>
          <h3 className="text-lg font-bold tracking-tight text-[#1c1917] mt-0.5">
            {activeProtein.name.replace(' fillets', '')} + {activeCarb.name}
          </h3>
          <p className="text-xs text-[#6b6661] mt-0.5">
            With {state.salads.map((s) => s.name.toLowerCase()).join(', ')}
            {activeCarb.id === 'spaghetti' && hasPesto ? ' + basil pesto' : ''}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#15803d]/12 text-[#15803d] shrink-0">
          100%
        </span>
      </div>

      <div className="space-y-2.5 pt-2.5 border-t hairline">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-medium text-[#78716c] w-14 shrink-0">Protein</span>
          {state.proteins.map((p) => (
            <button
              key={p.id}
              onClick={() => onPickProtein(p.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                p.id === activeProtein.id
                  ? 'bg-[#1c1917] text-white shadow-sm'
                  : 'bg-white/60 text-[#57534e] hover:bg-white/90'
              }`}
            >
              {p.name.replace(' fillets', '')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-medium text-[#78716c] w-14 shrink-0">Carb</span>
          {state.carbs.map((c) => (
            <button
              key={c.id}
              onClick={() => onPickCarb(c.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                c.id === activeCarb.id
                  ? 'bg-[#1c1917] text-white shadow-sm'
                  : 'bg-white/60 text-[#57534e] hover:bg-white/90'
              }`}
            >
              {c.name}
              {c.id === 'spaghetti' && hasPesto ? ' + Pesto' : ''}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SlotRow({
  slot,
  ingMap,
  onToggle,
}: {
  slot: RecipeSlot;
  ingMap: Map<string, Ingredient>;
  onToggle: (id: string, mode?: 'buy' | 'cycle') => void;
}) {
  // Single-ingredient slot
  if (slot.ingredient_ids.length === 1) {
    const ingId = slot.ingredient_ids[0];
    const ing = ingMap.get(ingId);
    const label = ing?.name ?? slot.label;
    return (
      <button
        onClick={() => onToggle(ingId)}
        className="w-full px-4 py-3 flex items-center justify-between text-left transition active:opacity-70"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
              slot.stocked
                ? 'bg-[#15803d] text-white'
                : 'border border-[#b45309] text-[#b45309]'
            }`}
          >
            {slot.stocked ? '✓' : '+'}
          </span>
          <span className="text-sm font-medium text-[#1c1917] truncate">
            {label}
            {slot.optional && <span className="text-xs text-[#78716c] ml-1.5">(optional)</span>}
          </span>
        </div>
        <span className="text-xs text-[#78716c] shrink-0 ml-2">{slot.amount}</span>
      </button>
    );
  }

  // Multi-ingredient anyOf bucket
  return (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#57534e]">
          {slot.stocked ? 'Any 1 stocked' : 'Pick any 1 · tap if bought'}
        </span>
        <span className="text-xs text-[#78716c]">{slot.amount}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {slot.ingredient_ids.map((id) => {
          const ing = ingMap.get(id);
          if (!ing) return null;
          return (
            <button
              key={id}
              onClick={() => onToggle(id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                ing.stock === 'stocked'
                  ? 'bg-[#15803d]/15 text-[#15803d]'
                  : ing.stock === 'low'
                    ? 'bg-[#b45309]/14 text-[#b45309]'
                    : 'bg-[#1c1917]/7 text-[#57534e]'
              }`}
            >
              {ing.stock !== 'need' ? '✓ ' : '+ '}
              {ing.name}
              {ing.stock === 'low' ? ' (Low)' : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function IngredientsView({
  ingredients,
  recipes,
  ingMap,
  ingView,
  setIngView,
  selectedLabel,
  setSelectedLabel,
  search,
  setSearch,
  saving,
  onToggle,
  onDelete,
  onTogglePlanned,
  onClearPlanned,
  onAdd,
}: {
  ingredients: Ingredient[];
  recipes: Recipe[];
  ingMap: Map<string, Ingredient>;
  ingView: IngView;
  setIngView: (v: IngView) => void;
  selectedLabel: string | null;
  setSelectedLabel: (l: string | null) => void;
  search: string;
  setSearch: (v: string) => void;
  saving: boolean;
  onToggle: (id: string, mode?: 'buy' | 'cycle') => void;
  onDelete: (item: Ingredient) => void;
  onTogglePlanned: (id: string) => void;
  onClearPlanned: () => void;
  onAdd: (e: React.FormEvent) => void;
}) {
  const q = search.trim().toLowerCase();
  const isStaple = (i: Ingredient) => i.labels.includes('staple');

  const sortByImpact = (a: Ingredient, b: Ingredient) =>
    Number(isStaple(b)) - Number(isStaple(a)) ||
    b.used_in.length - a.used_in.length ||
    a.name.localeCompare(b.name);

  const plannedRecipes = useMemo(() => recipes.filter((r) => r.planned), [recipes]);

  // Need shows 'need' + 'low' (everything to buy/restock); Stocked shows 'stocked' + 'low'
  const needed = useMemo(
    () =>
      ingredients
        .filter((i) => i.stock !== 'stocked')
        .sort(
          (a, b) =>
            Number(isStaple(b)) - Number(isStaple(a)) ||
            b.used_in.length - a.used_in.length ||
            Number(a.stock === 'low') - Number(b.stock === 'low') ||
            a.name.localeCompare(b.name)
        ),
    [ingredients]
  );
  const stocked = useMemo(
    () => ingredients.filter((i) => i.stock !== 'need').sort(sortByImpact),
    [ingredients]
  );
  const unusedStocked = useMemo(
    () =>
      stocked
        .filter((i) => !isStaple(i) && i.used_in.length === 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [stocked]
  );

  // Global search across all ingredients when typing in the search box
  const searchResults = useMemo(() => {
    if (!q) return [];
    return ingredients
      .filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.labels.some((l) => l.toLowerCase().includes(q)) ||
          i.used_in.some((u) => u.toLowerCase().includes(q))
      )
      .sort((a, b) => Number(a.stock !== 'need') - Number(b.stock !== 'need') || sortByImpact(a, b));
  }, [ingredients, q]);

  // Labels present among Stocked items (for Stocked tab filter row)
  const stockedLabels = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of stocked) {
      for (const l of i.labels) {
        counts.set(l, (counts.get(l) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label]) => label);
  }, [stocked]);

  const filteredStocked = useMemo(() => {
    if (!selectedLabel) return stocked;
    if (selectedLabel === '__unused__') return unusedStocked;
    return stocked.filter((i) => i.labels.includes(selectedLabel));
  }, [stocked, unusedStocked, selectedLabel]);

  const plannedNeeded = useMemo(() => {
    if (!plannedRecipes.length) return [];
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        isBucket: boolean;
        ingredientIds: string[];
        forRecipes: Set<string>;
      }
    >();

    for (const r of plannedRecipes) {
      for (const slot of r.slots) {
        if (slot.optional) continue;
        const ids = slot.ingredient_ids.filter((id) => ingMap.has(id));
        if (!ids.length) continue;
        const hasFull = ids.some((id) => ingMap.get(id)?.stock === 'stocked');
        if (hasFull) continue;
        const isBucket = ids.length > 1;
        const key = isBucket ? `bucket::${[...ids].sort().join('|')}` : ids[0];
        const existing = map.get(key) ?? {
          key,
          label: isBucket ? slot.label : ingMap.get(ids[0])?.name ?? slot.label,
          isBucket,
          ingredientIds: ids,
          forRecipes: new Set<string>(),
        };
        existing.forRecipes.add(r.title);
        map.set(key, existing);
      }
    }

    const visibleIds = new Set(Array.from(map.values()).flatMap((row) => row.ingredientIds));
    for (const staple of needed.filter(isStaple)) {
      if (visibleIds.has(staple.id)) continue;
      map.set(staple.id, {
        key: staple.id,
        label: staple.name,
        isBucket: false,
        ingredientIds: [staple.id],
        forRecipes: new Set<string>(),
      });
    }

    const isRowStaple = (row: { ingredientIds: string[] }) =>
      row.ingredientIds.some((id) => {
        const ing = ingMap.get(id);
        return ing ? isStaple(ing) : false;
      });

    return Array.from(map.values()).sort(
      (a, b) =>
        Number(isRowStaple(b)) - Number(isRowStaple(a)) ||
        b.forRecipes.size - a.forRecipes.size ||
        a.label.localeCompare(b.label)
    );
  }, [plannedRecipes, ingMap, needed]);

  function renderRow(item: Ingredient, emphasize = false, mode: 'buy' | 'cycle' = 'cycle') {
    return (
      <IngredientRow
        key={item.id}
        item={item}
        emphasize={emphasize}
        onToggle={(id) => onToggle(id, mode)}
        onDelete={onDelete}
        saving={saving}
      />
    );
  }

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div>
          <p className="text-xs font-medium text-[#78716c]">Home Pantry</p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#1c1917] leading-tight">
            Ingredients
          </h1>
        </div>

        {/* Search + Quick Add */}
        <form onSubmit={onAdd} className="flex items-center gap-2">
          <div className="flex-1 glass-pill rounded-2xl px-3.5 py-2 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search or add an ingredient..."
              className="w-full bg-transparent text-xs text-[#1c1917] placeholder:text-[#78716c] outline-none"
            />
          </div>
          {search.trim() && (
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-2 rounded-2xl text-xs font-semibold bg-[#1c1917] text-white shrink-0 flex items-center gap-1 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          )}
        </form>

        {/* 2-way Segmented Control: Need | Stocked */}
        {!q && (
          <div className="grid grid-cols-2 p-1 rounded-full glass-pill">
            <button
              onClick={() => setIngView('need')}
              className={`py-2 rounded-full text-xs font-semibold transition ${
                ingView === 'need' ? 'bg-[#1c1917] text-white shadow-sm' : 'text-[#57534e]'
              }`}
            >
              Need ({needed.length})
            </button>
            <button
              onClick={() => setIngView('stocked')}
              className={`py-2 rounded-full text-xs font-semibold transition ${
                ingView === 'stocked' ? 'bg-[#1c1917] text-white shadow-sm' : 'text-[#57534e]'
              }`}
            >
              Stocked ({stocked.length})
            </button>
          </div>
        )}

        {/* Single Contextual Filter Row */}
        {!q && ingView === 'need' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={onClearPlanned}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                plannedRecipes.length === 0
                  ? 'bg-[#1c1917]/14 text-[#1c1917]'
                  : 'glass-pill text-[#57534e]'
              }`}
            >
              All Needed
            </button>
            {recipes.map((r) => (
              <button
                key={r.id}
                onClick={() => onTogglePlanned(r.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  r.planned
                    ? 'bg-[#1c1917] text-white shadow-sm'
                    : 'glass-pill text-[#57534e]'
                }`}
              >
                {r.planned ? '✓ ' : ''}
                {r.title}
              </button>
            ))}
          </div>
        )}

        {!q && ingView === 'stocked' && (stockedLabels.length > 0 || unusedStocked.length > 0) && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedLabel(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                selectedLabel === null
                  ? 'bg-[#1c1917]/14 text-[#1c1917]'
                  : 'glass-pill text-[#57534e]'
              }`}
            >
              All
            </button>
            {unusedStocked.length > 0 && (
              <button
                onClick={() =>
                  setSelectedLabel(selectedLabel === '__unused__' ? null : '__unused__')
                }
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedLabel === '__unused__'
                    ? 'bg-[#b45309] text-white shadow-sm'
                    : 'bg-[#b45309]/12 text-[#b45309]'
                }`}
              >
                Unused ({unusedStocked.length})
              </button>
            )}
            {stockedLabels.map((label) => (
              <button
                key={label}
                onClick={() => setSelectedLabel(selectedLabel === label ? null : label)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition ${
                  selectedLabel === label
                    ? 'bg-[#1c1917] text-white shadow-sm'
                    : 'glass-pill text-[#57534e]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="space-y-4">
        {/* Global Search Results */}
        {q ? (
          <section className="space-y-2">
            <div className="px-1 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                Matching "{search.trim()}"
              </span>
              <span className="text-xs text-[#78716c]">{searchResults.length}</span>
            </div>
            {searchResults.length > 0 ? (
              <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden">
                {searchResults.map((i) => renderRow(i))}
              </div>
            ) : (
              <div className="glass-card rounded-[24px] p-5 text-xs text-[#78716c] text-center">
                Not in your list yet — tap <strong>Add</strong> above to add it.
              </div>
            )}
          </section>
        ) : ingView === 'need' ? (
          plannedRecipes.length > 0 ? (
            <section className="space-y-2">
              <div className="px-1 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                  Recipe needs and staples
                </span>
                <span className="text-xs text-[#78716c]">{plannedNeeded.length}</span>
              </div>
              {plannedNeeded.length === 0 ? (
                <div className="glass-card rounded-[24px] p-5 text-xs font-semibold text-[#15803d] text-center">
                  ✓ Selected recipes and pantry staples are stocked.
                </div>
              ) : (
                <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden">
                  {plannedNeeded.map((it) => {
                    const forList = Array.from(it.forRecipes);
                    if (it.isBucket) {
                      return (
                        <div key={it.key} className="px-4 py-3 space-y-2">
                          <div className="text-xs font-semibold text-[#b45309]">
                            Pick 1 · {forList.join(' + ')}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {it.ingredientIds.map((id) => {
                              const ing = ingMap.get(id);
                              if (!ing) return null;
                              return (
                                <button
                                  key={id}
                                  onClick={() => onToggle(id, 'buy')}
                                  className={`px-3 py-1.5 rounded-full text-xs font-semibold active:opacity-70 transition ${
                                    ing.stock === 'low'
                                      ? 'bg-[#b45309]/14 text-[#b45309]'
                                      : 'bg-[#1c1917]/8 text-[#1c1917]'
                                  }`}
                                >
                                  + {ing.name}
                                  {ing.stock === 'low' ? ' (Low)' : ''}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    const ing = ingMap.get(it.ingredientIds[0]);
                    if (!ing) return null;
                    return (
                      <button
                        key={it.key}
                        onClick={() => onToggle(ing.id, 'buy')}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition active:opacity-70"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-[#1c1917] truncate">
                              {ing.name}
                            </span>
                            {ing.labels.map((label) => (
                              <span
                                key={label}
                                className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#1c1917]/8 text-[#57534e] uppercase shrink-0"
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                          <div
                            className={`text-xs mt-0.5 truncate ${
                              forList.length > 1
                                ? 'text-[#0369a1] font-semibold'
                                : 'text-[#78716c]'
                            }`}
                          >
                            {forList.length ? `For ${forList.join(' + ')}` : 'Pantry staple'}
                          </div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                            ing.stock === 'low'
                              ? 'bg-[#b45309]/14 text-[#b45309]'
                              : 'bg-[#1c1917]/7 text-[#78716c]'
                          }`}
                        >
                          {ing.stock === 'low' ? 'Low' : 'Need'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-2">
              {needed.length > 0 ? (
                <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden">
                  {needed.map((i) => renderRow(i, true, 'buy'))}
                </div>
              ) : (
                <div className="glass-card rounded-[24px] p-5 text-xs font-semibold text-[#15803d] text-center">
                  ✓ Everything is stocked!
                </div>
              )}
            </section>
          )
        ) : (
          <section className="space-y-2">
            {filteredStocked.length > 0 ? (
              <div className="glass-card rounded-[26px] divide-y hairline overflow-hidden">
                {filteredStocked.map((i) => renderRow(i))}
              </div>
            ) : (
              <div className="glass-card rounded-[24px] p-5 text-xs text-[#78716c] text-center">
                Nothing marked Stocked{selectedLabel ? ' in this filter' : ' yet'}.
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

const DELETE_WIDTH = 80;

function IngredientRow({ item, emphasize, onToggle, onDelete, saving }: {
  item: Ingredient;
  emphasize: boolean;
  onToggle: (id: string, mode?: 'buy' | 'cycle') => void;
  onDelete: (item: Ingredient) => void;
  saving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressTap = useRef(false);
  const offset = dragOffset ?? (open ? -DELETE_WIDTH : 0);
  const count = item.used_in.length;
  const staple = item.labels.includes('staple');

  return (
    <div
      className="relative overflow-hidden"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'Delete') {
          e.preventDefault();
          setOpen(true);
        } else if (e.key === 'Escape' || e.key === 'ArrowRight') {
          e.currentTarget.querySelector('button')?.focus();
          setOpen(false);
        }
      }}
    >
      <div
        className={dragOffset === null ? 'motion-safe:transition-transform duration-150' : ''}
        style={{ transform: `translateX(${offset}px)` }}
      >
        <button
          className="w-full touch-pan-y select-none px-4 py-3 flex items-center justify-between gap-3 text-left"
          aria-keyshortcuts="ArrowLeft Delete"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            start.current = { x: e.clientX, y: e.clientY };
            suppressTap.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!start.current || !e.isPrimary) return;
            const dx = e.clientX - start.current.x;
            const dy = e.clientY - start.current.y;
            if (!suppressTap.current) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
              suppressTap.current = true;
              if (Math.abs(dy) >= Math.abs(dx)) {
                start.current = null;
                return;
              }
            }
            setDragOffset(Math.max(-DELETE_WIDTH, Math.min(0, (open ? -DELETE_WIDTH : 0) + dx)));
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary) return;
            if (start.current && suppressTap.current) {
              const dx = e.clientX - start.current.x;
              if (Math.abs(dx) >= 32) setOpen(dx < 0);
            }
            start.current = null;
            setDragOffset(null);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDragOffset(null);
          }}
          onClick={(e) => {
            if (e.detail && suppressTap.current) return;
            if (open) setOpen(false);
            else onToggle(item.id);
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold text-[#1c1917] truncate">{item.name}</span>
              {item.labels.map((label) => (
                <span
                  key={label}
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#1c1917]/8 text-[#57534e] uppercase shrink-0"
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="text-xs mt-0.5 truncate">
              {staple && count === 0 ? (
                <span className="text-[#78716c]">Pantry staple</span>
              ) : count === 0 ? (
                <span className="text-[#b45309] font-medium">Not in any recipe</span>
              ) : (
                <span
                  className={
                    emphasize && count >= 2 ? 'text-[#0369a1] font-semibold' : 'text-[#78716c]'
                  }
                >
                  Works for {count} · {item.used_in.join(', ')}
                </span>
              )}
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition ${
              item.stock === 'stocked'
                ? 'bg-[#15803d]/14 text-[#15803d]'
                : item.stock === 'low'
                  ? 'bg-[#b45309]/14 text-[#b45309]'
                  : 'bg-[#1c1917]/7 text-[#78716c]'
            }`}
          >
            {item.stock === 'stocked'
              ? 'Stocked'
              : item.stock === 'low'
                ? 'Low'
                : 'Need'}
          </span>
        </button>
        <button
          type="button"
          aria-label={`Delete ${item.name}`}
          aria-hidden={!open}
          tabIndex={open ? 0 : -1}
          disabled={!open || saving}
          onClick={() => { setOpen(false); onDelete(item); }}
          style={{ width: DELETE_WIDTH }}
          className="absolute inset-y-0 left-full bg-red-600 text-sm font-semibold text-white"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
