from datetime import date, timedelta
from typing import Any, Dict, List

MEAL_LIBRARY: Dict[str, Dict[str, List[Dict[str, Any]]]] = {
    "vegetarian": {
        "breakfast": [
            {
                "meal_name": "Vegetable Poha",
                "description": "Flattened rice cooked gently with peas, carrots, turmeric, mustard seeds, and roasted peanuts.",
                "ingredients": ["Flattened rice (Poha)", "Green peas", "Carrots", "Roasted peanuts", "Lemon", "Curry leaves", "Turmeric"],
                "protein_grams": 9.5,
                "fibre_grams": 5.0,
                "prep_time_minutes": 15,
                "tags": ["Iron-friendly", "Warm", "Quick"],
            },
            {
                "meal_name": "Moong Dal Chilla with Mint Chutney",
                "description": "Savory lentil crepes filled with grated paneer and fresh herbs.",
                "ingredients": ["Yellow moong dal", "Paneer", "Coriander", "Mint", "Ginger", "Cumin"],
                "protein_grams": 16.0,
                "fibre_grams": 6.5,
                "prep_time_minutes": 20,
                "tags": ["High-protein", "Fibre-rich"],
            },
            {
                "meal_name": "Overnight Oats with Chia & Berries",
                "description": "Creamy rolled oats soaked in almond milk with chia seeds, cinnamon, and seasonal fruit.",
                "ingredients": ["Rolled oats", "Chia seeds", "Almond milk", "Seasonal berries", "Cinnamon", "Walnuts"],
                "protein_grams": 11.0,
                "fibre_grams": 8.0,
                "prep_time_minutes": 10,
                "tags": ["Fibre-rich", "No-cook"],
            },
        ],
        "lunch": [
            {
                "meal_name": "Dal, Rice, Vegetables & Curd",
                "description": "Comforting yellow toor dal with steamed rice, sautéed seasonal sabzi, and probiotic plain curd.",
                "ingredients": ["Toor dal", "Basmati rice", "Seasonal greens/bhindi", "Plain curd", "Ghee", "Cumin"],
                "protein_grams": 18.0,
                "fibre_grams": 8.5,
                "prep_time_minutes": 30,
                "tags": ["Balanced", "Gut-friendly"],
            },
            {
                "meal_name": "Rajma Chawal with Cucumber Kachumber",
                "description": "Slow-simmered kidney bean curry paired with steamed rice and crisp cucumber-tomato salad.",
                "ingredients": ["Kidney beans (Rajma)", "Rice", "Tomatoes", "Onions", "Cucumber", "Coriander"],
                "protein_grams": 19.5,
                "fibre_grams": 11.0,
                "prep_time_minutes": 35,
                "tags": ["High-protein", "Fibre-rich"],
            },
            {
                "meal_name": "Jowar Bhakri, Palak Paneer & Salad",
                "description": "Wholesome sorghum flatbread served with iron-rich spinach paneer and fresh lemon salad.",
                "ingredients": ["Jowar flour", "Spinach", "Paneer", "Garlic", "Lemon", "Carrots"],
                "protein_grams": 21.0,
                "fibre_grams": 7.5,
                "prep_time_minutes": 30,
                "tags": ["High-protein", "Millet-based"],
            },
        ],
        "snack": [
            {
                "meal_name": "Roasted Chana",
                "description": "Crunchy dry-roasted chickpeas lightly seasoned with rock salt and jeera.",
                "ingredients": ["Roasted chana (chickpeas)", "Cumin powder"],
                "protein_grams": 8.0,
                "fibre_grams": 5.5,
                "prep_time_minutes": 5,
                "tags": ["High-protein", "On-the-go"],
            },
            {
                "meal_name": "Makhana & Pumpkin Seed Mix",
                "description": "Lightly toasted fox nuts with pumpkin seeds and a pinch of turmeric.",
                "ingredients": ["Makhana (fox nuts)", "Pumpkin seeds", "Ghee", "Turmeric"],
                "protein_grams": 7.5,
                "fibre_grams": 3.5,
                "prep_time_minutes": 10,
                "tags": ["Magnesium-rich", "Light"],
            },
            {
                "meal_name": "Sprouts Chaat Bowl",
                "description": "Steamed moong sprouts tossed with pomegranate, cucumber, and fresh lemon juice.",
                "ingredients": ["Moong sprouts", "Pomegranate", "Cucumber", "Lemon", "Chaat masala"],
                "protein_grams": 10.5,
                "fibre_grams": 6.0,
                "prep_time_minutes": 10,
                "tags": ["High-protein", "Fibre-rich"],
            },
        ],
        "dinner": [
            {
                "meal_name": "Vegetable Khichdi",
                "description": "Soothing one-pot moong dal and rice khichdi simmered with bottle gourd, carrots, and mild spices.",
                "ingredients": ["Moong dal", "Rice", "Bottle gourd", "Carrots", "Ginger", "Ghee"],
                "protein_grams": 14.0,
                "fibre_grams": 7.0,
                "prep_time_minutes": 25,
                "tags": ["Easy-to-digest", "Comforting"],
            },
            {
                "meal_name": "Quinoa & Roasted Vegetable Bowl",
                "description": "Warm quinoa tossed with roasted broccoli, chickpeas, bell peppers, and tahini-lemon drizzle.",
                "ingredients": ["Quinoa", "Chickpeas", "Broccoli", "Bell peppers", "Tahini", "Lemon"],
                "protein_grams": 17.0,
                "fibre_grams": 9.0,
                "prep_time_minutes": 25,
                "tags": ["Fibre-rich", "High-protein"],
            },
            {
                "meal_name": "Besan Vegetable Handvo & Soup",
                "description": "Savory baked lentil-vegetable cake paired with a warm tomato-coriander soup.",
                "ingredients": ["Besan (gram flour)", "Bottle gourd", "Sesame seeds", "Tomatoes", "Coriander"],
                "protein_grams": 15.0,
                "fibre_grams": 6.5,
                "prep_time_minutes": 30,
                "tags": ["Wholesome", "Light"],
            },
        ],
    },
    "vegan": {
        "breakfast": [
            {
                "meal_name": "Vegetable Poha with Peanuts",
                "description": "Light flattened rice with green peas, carrots, and crunchy peanuts.",
                "ingredients": ["Poha", "Peas", "Carrots", "Peanuts", "Lemon"],
                "protein_grams": 9.5,
                "fibre_grams": 5.0,
                "prep_time_minutes": 15,
                "tags": ["Plant-based", "Quick"],
            },
            {
                "meal_name": "Tofu & Spinach Besan Chilla",
                "description": "Chickpea flour pancakes stuffed with crumbled spiced tofu and greens.",
                "ingredients": ["Besan", "Firm tofu", "Spinach", "Turmeric", "Cumin"],
                "protein_grams": 17.0,
                "fibre_grams": 6.0,
                "prep_time_minutes": 20,
                "tags": ["High-protein", "Dairy-free"],
            },
        ],
        "lunch": [
            {
                "meal_name": "Chana Masala, Brown Rice & Greens",
                "description": "Spiced chickpea stew with steamed brown rice and sautéed spinach.",
                "ingredients": ["Chickpeas", "Brown rice", "Tomatoes", "Spinach", "Ginger"],
                "protein_grams": 18.0,
                "fibre_grams": 10.5,
                "prep_time_minutes": 30,
                "tags": ["High-protein", "Fibre-rich"],
            },
            {
                "meal_name": "Masoor Dal, Millet Roti & Salad",
                "description": "Red lentil dal with bajra/jowar roti and fresh kachumber.",
                "ingredients": ["Red lentils", "Jowar flour", "Cucumber", "Tomatoes", "Lemon"],
                "protein_grams": 16.5,
                "fibre_grams": 9.0,
                "prep_time_minutes": 30,
                "tags": ["Balanced", "Plant-based"],
            },
        ],
        "snack": [
            {
                "meal_name": "Roasted Chana & Almonds",
                "description": "Crunchy roasted chickpeas paired with soaked almonds.",
                "ingredients": ["Roasted chana", "Almonds"],
                "protein_grams": 9.0,
                "fibre_grams": 5.5,
                "prep_time_minutes": 5,
                "tags": ["High-protein", "Plant-based"],
            },
        ],
        "dinner": [
            {
                "meal_name": "Coconut Lentil & Vegetable Khichdi",
                "description": "Warm moong dal and vegetable khichdi finished with a splash of coconut milk.",
                "ingredients": ["Moong dal", "Rice", "Carrots", "Peas", "Coconut milk"],
                "protein_grams": 14.0,
                "fibre_grams": 7.5,
                "prep_time_minutes": 25,
                "tags": ["Soothing", "Dairy-free"],
            },
        ],
    },
    "non_vegetarian": {
        "breakfast": [
            {
                "meal_name": "Masala Egg Bhurji & Multigrain Toast",
                "description": "Soft scrambled eggs with onions, tomatoes, spinach, and whole-grain toast.",
                "ingredients": ["Eggs", "Multigrain bread", "Spinach", "Tomatoes", "Onions"],
                "protein_grams": 18.0,
                "fibre_grams": 4.5,
                "prep_time_minutes": 15,
                "tags": ["High-protein", "Warm"],
            },
            {
                "meal_name": "Vegetable Poha with Boiled Egg",
                "description": "Classic vegetable poha served alongside a soft-boiled egg for extra protein.",
                "ingredients": ["Poha", "Egg", "Peas", "Peanuts", "Lemon"],
                "protein_grams": 15.5,
                "fibre_grams": 4.5,
                "prep_time_minutes": 15,
                "tags": ["High-protein", "Balanced"],
            },
        ],
        "lunch": [
            {
                "meal_name": "Grilled Herb Chicken, Dal & Brown Rice",
                "description": "Tender pan-seared herb chicken with yellow dal, steamed rice, and cucumber raita.",
                "ingredients": ["Chicken breast", "Yellow dal", "Brown rice", "Curd", "Cucumber"],
                "protein_grams": 30.0,
                "fibre_grams": 6.5,
                "prep_time_minutes": 30,
                "tags": ["High-protein", "Balanced"],
            },
            {
                "meal_name": "Fish Curry, Steamed Rice & Stir-Fried Beans",
                "description": "Light homestyle fish curry served with rice and sautéed French beans.",
                "ingredients": ["Rohu/Salmon fillet", "Rice", "French beans", "Turmeric", "Garlic"],
                "protein_grams": 26.0,
                "fibre_grams": 5.5,
                "prep_time_minutes": 30,
                "tags": ["Omega-3", "High-protein"],
            },
        ],
        "snack": [
            {
                "meal_name": "Roasted Chana & Greek Yogurt",
                "description": "Crunchy roasted chana paired with cool plain yogurt.",
                "ingredients": ["Roasted chana", "Greek yogurt"],
                "protein_grams": 13.0,
                "fibre_grams": 4.5,
                "prep_time_minutes": 5,
                "tags": ["High-protein"],
            },
        ],
        "dinner": [
            {
                "meal_name": "Warm Chicken & Vegetable Soup with Quinoa",
                "description": "Nourishing broth with shredded chicken, carrots, spinach, and cooked quinoa.",
                "ingredients": ["Chicken", "Quinoa", "Carrots", "Spinach", "Ginger"],
                "protein_grams": 24.0,
                "fibre_grams": 6.0,
                "prep_time_minutes": 25,
                "tags": ["Light", "High-protein"],
            },
        ],
    },
}

PROTEIN_RICH_SUGGESTIONS = [
    {"name": "Moong Dal & Paneer Chilla", "protein": "16g / serving", "note": "Great morning steadiness"},
    {"name": "Roasted Chana & Pumpkin Seeds", "protein": "11g / handful", "note": "Easy afternoon snack"},
    {"name": "Sprouted Moong Salad", "protein": "12g / bowl", "note": "Light and mineral-rich"},
    {"name": "Greek Yogurt / Hung Curd Bowl", "protein": "14g / cup", "note": "Probiotic + protein support"},
    {"name": "Tofu or Egg Scramble", "protein": "17g / serving", "note": "Satisfying savory option"},
]

FIBRE_RICH_SUGGESTIONS = [
    {"name": "Chia & Flaxseed Overnight Oats", "fibre": "9g / bowl", "note": "Gentle digestive support"},
    {"name": "Rajma / Chickpea Bowl", "fibre": "11g / serving", "note": "Slow-release energy"},
    {"name": "Jowar or Bajra Bhakri with Greens", "fibre": "8g / meal", "note": "Whole millet nourishment"},
    {"name": "Guava, Pear & Berries", "fibre": "6g / serving", "note": "Whole-fruit hydration & fibre"},
    {"name": "Vegetable Khichdi with Bottle Gourd", "fibre": "7g / bowl", "note": "Warm and soothing"},
]


def _matches_allergies(meal: Dict[str, Any], allergies: List[str]) -> bool:
    if not allergies:
        return False
    lower_ing = " ".join(meal.get("ingredients", [])).lower() + " " + meal.get("meal_name", "").lower()
    for a in allergies:
        a_clean = a.strip().lower()
        if not a_clean:
            continue
        if a_clean in lower_ing:
            return True
        if a_clean in ("dairy", "milk", "lactose") and any(w in lower_ing for w in ["curd", "paneer", "yogurt", "ghee", "milk"]):
            return True
        if a_clean in ("nuts", "peanut", "peanuts") and any(w in lower_ing for w in ["peanut", "almond", "walnut"]):
            return True
    return False


def pick_weekly_meals(
    dietary_preference: str,
    allergies: List[str],
    week_start: date,
) -> List[Dict[str, Any]]:
    pref_key = dietary_preference if dietary_preference in MEAL_LIBRARY else "vegetarian"
    lib = MEAL_LIBRARY[pref_key]
    fallback_lib = MEAL_LIBRARY["vegan"]  # safe fallback if dairy allergy filters vegetarian meals

    days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    slots = ["breakfast", "lunch", "snack", "dinner"]
    planned: List[Dict[str, Any]] = []

    for day_idx, day_name in enumerate(days):
        meal_date = week_start + timedelta(days=day_idx)
        for slot in slots:
            candidates = [m for m in lib.get(slot, []) if not _matches_allergies(m, allergies)]
            if not candidates:
                candidates = [m for m in fallback_lib.get(slot, []) if not _matches_allergies(m, allergies)]
            if not candidates:
                candidates = lib.get(slot, [])
            chosen = candidates[day_idx % len(candidates)]
            planned.append({
                "meal_date": meal_date,
                "day_of_week": day_name,
                "meal_slot": slot,
                **chosen,
            })
    return planned


def build_grocery_list(meals: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen = {}
    for m in meals:
        for ing in m.get("ingredients", []):
            key = ing.strip()
            if key not in seen:
                seen[key] = {"item": key, "checked": False, "category": _categorize_ingredient(key)}
    return list(seen.values())


def _categorize_ingredient(name: str) -> str:
    lower = name.lower()
    if any(k in lower for k in ["spinach", "carrot", "pea", "cucumber", "tomato", "onion", "gourd", "broccoli", "pepper", "mint", "coriander", "lemon", "berry", "pomegranate", "ginger", "garlic", "bean"]):
        return "Fresh Produce"
    if any(k in lower for k in ["dal", "lentil", "rice", "poha", "oat", "quinoa", "flour", "chana", "chickpea", "rajma", "besan", "bread"]):
        return "Grains & Lentils"
    if any(k in lower for k in ["curd", "paneer", "milk", "yogurt", "tofu", "egg", "chicken", "fish"]):
        return "Proteins & Dairy"
    return "Pantry, Seeds & Spices"
