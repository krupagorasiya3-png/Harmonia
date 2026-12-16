import React, { useEffect, useState } from "react";
import {
  Check,
  CheckSquare,
  Clock,
  Heart,
  Info,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Square,
  Utensils,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import { cn } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Modal } from "../components/ui/Primitives";

interface Meal {
  id: number;
  meal_date: string;
  day_of_week: string;
  meal_slot: string;
  meal_name: string;
  description: string;
  ingredients: string[];
  protein_grams: number;
  fibre_grams: number;
  prep_time_minutes: number;
  tags: string[];
  is_completed: boolean;
  is_favorite: boolean;
}

interface NutritionData {
  has_plan: boolean;
  plan: { id: number; title: string; dietary_type: string; week_start_date: string; is_demo_data: boolean } | null;
  today_meals: Meal[];
  weekly_meals: Meal[];
  favorites: Meal[];
  grocery_list: Array<{ item: string; checked: boolean; category: string }>;
  protein_suggestions: Array<{ name: string; protein: string; note: string }>;
  fibre_suggestions: Array<{ name: string; fibre: string; note: string }>;
}

const SLOT_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snack: "Healthy Snack",
  dinner: "Dinner",
};

export const NutritionPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<NutritionData | null>(null);
  const [tab, setTab] = useState<"today" | "weekly" | "grocery" | "favorites">("today");
  const [detailMeal, setDetailMeal] = useState<Meal | null>(null);
  const [generating, setGenerating] = useState(false);

  const loadNutrition = async () => {
    const res = await apiRequest<NutritionData>("/api/nutrition");
    setData(res);
  };

  useEffect(() => {
    loadNutrition();
  }, []);

  const handleGeneratePlan = async (dietOverride?: string) => {
    setGenerating(true);
    try {
      await apiRequest("/api/nutrition/generate", {
        method: "POST",
        body: JSON.stringify({
          dietary_preference: dietOverride || user?.profile?.dietary_preference || "vegetarian",
        }),
      });
      await loadNutrition();
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleComplete = async (mealId: number) => {
    await apiRequest(`/api/nutrition/meals/${mealId}/toggle-complete`, { method: "POST" });
    loadNutrition();
  };

  const handleToggleFavorite = async (mealId: number) => {
    await apiRequest(`/api/nutrition/meals/${mealId}/toggle-favorite`, { method: "POST" });
    loadNutrition();
  };

  const handleReplaceMeal = async (mealId: number) => {
    await apiRequest(`/api/nutrition/meals/${mealId}/replace`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    loadNutrition();
  };

  const handleToggleGrocery = async (idx: number) => {
    await apiRequest(`/api/nutrition/grocery/${idx}/toggle`, { method: "POST" });
    loadNutrition();
  };

  const todayMeals = data?.today_meals || [];
  const completedCount = todayMeals.filter((m) => m.is_completed).length;

  const groupedByDay = (data?.weekly_meals || []).reduce<Record<string, Meal[]>>((acc, m) => {
    acc[m.day_of_week] = acc[m.day_of_week] || [];
    acc[m.day_of_week].push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#26232B]">Nutrition & Diet Planner</h1>
          <p className="text-sm text-[#5E5768] mt-1">
            Gentle, nourishing meal ideas personalized to your preferences—no restrictive rules.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => handleGeneratePlan("vegetarian")} disabled={generating}>
            Vegetarian Plan
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleGeneratePlan("vegan")} disabled={generating}>
            Vegan Plan
          </Button>
          <Button size="sm" onClick={() => handleGeneratePlan()} disabled={generating}>
            <Sparkles className="w-4 h-4" /> {generating ? "Creating..." : "Regenerate Weekly Plan"}
          </Button>
        </div>
      </div>

      {/* Tabs + Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex rounded-xl bg-[#F5F1EC] p-1 w-fit">
          {[
            { key: "today", label: "Today's Meals" },
            { key: "weekly", label: "Weekly Planner" },
            { key: "grocery", label: "Grocery List" },
            { key: "favorites", label: "Favorites" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key as any)}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-medium transition",
                tab === t.key ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {data?.has_plan && (
          <div className="flex items-center gap-2">
            <Badge tone="sage">
              {completedCount} / {todayMeals.length} Today Completed
            </Badge>
            <Badge tone="lavender" className="capitalize">
              {data.plan?.dietary_type?.replace("_", "-")}
            </Badge>
          </div>
        )}
      </div>

      {!data?.has_plan ? (
        <Card className="p-8">
          <EmptyState
            icon={<Utensils className="w-6 h-6" />}
            title="Create your personalized weekly meal plan"
            description="Generate a balanced 7-day meal plan tailored to your dietary preferences and allergies."
            action={<Button onClick={() => handleGeneratePlan()}>Generate Weekly Meal Plan</Button>}
          />
        </Card>
      ) : (
        <>
          {tab === "today" && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {todayMeals.map((meal) => (
                <Card
                  key={meal.id}
                  hover
                  className={cn(
                    "p-5 flex flex-col justify-between",
                    meal.is_completed && "border-[#CFE0CA] bg-[#FAFDF9]"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Badge tone="lavender">{SLOT_LABELS[meal.meal_slot] || meal.meal_slot}</Badge>
                      <button
                        onClick={() => handleToggleFavorite(meal.id)}
                        aria-label="Favorite meal"
                        className={cn(
                          "p-1.5 rounded-lg transition",
                          meal.is_favorite ? "text-[#D96A8B] bg-[#FAF0F3]" : "text-[#8B8396] hover:bg-[#F5F1EC]"
                        )}
                      >
                        <Heart className={cn("w-4 h-4", meal.is_favorite && "fill-current")} />
                      </button>
                    </div>
                    <h3 className="font-serif text-xl text-[#26232B]">{meal.meal_name}</h3>
                    <p className="text-xs text-[#5E5768] mt-2 leading-relaxed line-clamp-3">
                      {meal.description}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3 text-[11px] text-[#5E5768]">
                      <span>Protein: <strong>{meal.protein_grams}g</strong></span>
                      <span>•</span>
                      <span>Fibre: <strong>{meal.fibre_grams}g</strong></span>
                      <span>•</span>
                      <span className="flex items-center gap-0.5"><Clock className="w-3 h-3" /> {meal.prep_time_minutes}m</span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F2EEF8] flex items-center justify-between gap-2">
                    <Button
                      size="sm"
                      variant={meal.is_completed ? "soft" : "primary"}
                      onClick={() => handleToggleComplete(meal.id)}
                      className="flex-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {meal.is_completed ? "Completed" : "Mark Done"}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => handleReplaceMeal(meal.id)} title="Swap meal">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDetailMeal(meal)}>
                      Details
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {tab === "weekly" && (
            <div className="space-y-4">
              {Object.entries(groupedByDay).map(([dayName, dayMeals]) => (
                <Card key={dayName} className="p-5">
                  <h3 className="font-serif text-lg text-[#26232B] mb-3">{dayName}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {dayMeals.map((m) => (
                      <div key={m.id} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2] flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8065C7]">
                            {SLOT_LABELS[m.meal_slot] || m.meal_slot}
                          </span>
                          <p className="text-sm font-medium text-[#26232B] mt-1">{m.meal_name}</p>
                        </div>
                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#F0ECF6]">
                          <button
                            onClick={() => handleToggleComplete(m.id)}
                            className="text-[11px] font-medium text-[#8065C7] hover:underline"
                          >
                            {m.is_completed ? "Completed" : "Mark done"}
                          </button>
                          <button
                            onClick={() => setDetailMeal(m)}
                            className="text-[11px] text-[#5E5768] hover:text-[#26232B]"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {tab === "grocery" && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBasket className="w-5 h-5 text-[#8065C7]" />
                  <h3 className="font-serif text-xl text-[#26232B]">Weekly Grocery List</h3>
                </div>
                <span className="text-xs text-[#5E5768]">
                  {data.grocery_list.filter((g) => g.checked).length} of {data.grocery_list.length} gathered
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {data.grocery_list.map((g, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleToggleGrocery(idx)}
                    className={cn(
                      "flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition",
                      g.checked
                        ? "bg-[#EEF3EC]/60 border-[#D9E5D5] text-[#5E5768] line-through"
                        : "bg-[#FAF9F6] border-[#EBE6F2] text-[#26232B] hover:border-[#A78BFA]"
                    )}
                  >
                    <span className="flex items-center gap-2 text-xs font-medium">
                      {g.checked ? (
                        <CheckSquare className="w-4 h-4 text-[#4C6645]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8B8396]" />
                      )}
                      {g.item}
                    </span>
                    <span className="text-[10px] text-[#8B8396]">{g.category}</span>
                  </button>
                ))}
              </div>
            </Card>
          )}

          {tab === "favorites" && (
            <Card className="p-6">
              <h3 className="font-serif text-xl text-[#26232B] mb-4">Saved Favorite Meals</h3>
              {data.favorites.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {data.favorites.map((m) => (
                    <div key={m.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2]">
                      <Badge tone="blush" className="mb-2">{SLOT_LABELS[m.meal_slot] || m.meal_slot}</Badge>
                      <h4 className="font-medium text-sm text-[#26232B]">{m.meal_name}</h4>
                      <p className="text-xs text-[#5E5768] mt-1">{m.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Heart className="w-5 h-5" />}
                  title="No saved favorites yet"
                  description="Tap the heart icon on any meal card to keep your favorite meals handy."
                />
              )}
            </Card>
          )}
        </>
      )}

      {/* Protein & Fibre Rich Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Protein-Rich Suggestions</h3>
          <p className="text-xs text-[#5E5768] mb-4">Steady energy and satiety throughout your day</p>
          <div className="space-y-2.5">
            {(data?.protein_suggestions || []).map((p, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <div>
                  <p className="text-xs font-semibold text-[#26232B]">{p.name}</p>
                  <p className="text-[11px] text-[#5E5768]">{p.note}</p>
                </div>
                <Badge tone="lavender">{p.protein}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-serif text-xl text-[#26232B] mb-1">Fibre-Rich Suggestions</h3>
          <p className="text-xs text-[#5E5768] mb-4">Wholesome whole grains, legumes, and fresh produce</p>
          <div className="space-y-2.5">
            {(data?.fibre_suggestions || []).map((f, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2]">
                <div>
                  <p className="text-xs font-semibold text-[#26232B]">{f.name}</p>
                  <p className="text-[11px] text-[#5E5768]">{f.note}</p>
                </div>
                <Badge tone="sage">{f.fibre}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] p-4 flex items-start gap-2.5 text-xs text-[#5E5768]">
        <Info className="w-4 h-4 text-[#8065C7] shrink-0 mt-0.5" />
        Harmonia nutrition suggestions focus on balanced, enjoyable everyday meals. Food plans support general wellbeing and are not a medical treatment for PCOD/PCOS.
      </div>

      {/* Meal Details Modal */}
      <Modal
        open={!!detailMeal}
        onClose={() => setDetailMeal(null)}
        title={detailMeal?.meal_name || "Meal Details"}
        subtitle={detailMeal ? `${detailMeal.day_of_week} • ${SLOT_LABELS[detailMeal.meal_slot] || detailMeal.meal_slot}` : undefined}
      >
        {detailMeal && (
          <div className="space-y-4">
            <p className="text-sm text-[#5E5768] leading-relaxed">{detailMeal.description}</p>
            <div className="flex gap-3">
              <Badge tone="lavender">Protein: {detailMeal.protein_grams}g</Badge>
              <Badge tone="sage">Fibre: {detailMeal.fibre_grams}g</Badge>
              <Badge tone="neutral">{detailMeal.prep_time_minutes} min prep</Badge>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8B8396] mb-2">Ingredients</h4>
              <ul className="grid grid-cols-2 gap-1.5 text-xs text-[#26232B]">
                {detailMeal.ingredients.map((ing) => (
                  <li key={ing} className="px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EBE6F2]">
                    {ing}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
