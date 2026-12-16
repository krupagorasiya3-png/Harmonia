from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import MealRecord, NutritionPlan, User
from ..schemas import MealReplaceRequest, NutritionGenerateRequest
from ..services.nutrition_catalog import (
    FIBRE_RICH_SUGGESTIONS,
    MEAL_LIBRARY,
    PROTEIN_RICH_SUGGESTIONS,
    build_grocery_list,
    pick_weekly_meals,
)

router = APIRouter(prefix="/api/nutrition", tags=["Nutrition & Diet"])


def _serialize_meal(m: MealRecord):
    return {
        "id": m.id,
        "plan_id": m.plan_id,
        "meal_date": m.meal_date.isoformat(),
        "day_of_week": m.day_of_week,
        "meal_slot": m.meal_slot,
        "meal_name": m.meal_name,
        "description": m.description,
        "ingredients": m.ingredients or [],
        "protein_grams": m.protein_grams,
        "fibre_grams": m.fibre_grams,
        "prep_time_minutes": m.prep_time_minutes,
        "tags": m.tags or [],
        "is_completed": m.is_completed,
        "is_favorite": m.is_favorite,
        "is_demo_data": m.is_demo_data,
    }


@router.get("")
def get_nutrition(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    plan = (
        db.query(NutritionPlan)
        .filter(NutritionPlan.user_id == current_user.id, NutritionPlan.is_active == True)
        .order_by(NutritionPlan.created_at.desc())
        .first()
    )
    if not plan:
        return {
            "has_plan": False,
            "plan": None,
            "today_meals": [],
            "weekly_meals": [],
            "favorites": [],
            "grocery_list": [],
            "protein_suggestions": PROTEIN_RICH_SUGGESTIONS,
            "fibre_suggestions": FIBRE_RICH_SUGGESTIONS,
        }

    meals = (
        db.query(MealRecord)
        .filter(MealRecord.plan_id == plan.id, MealRecord.user_id == current_user.id)
        .order_by(MealRecord.meal_date.asc(), MealRecord.id.asc())
        .all()
    )
    today_meals = [_serialize_meal(m) for m in meals if m.meal_date == today]
    # If week rolled over, still show Monday's or closest day for convenience
    if not today_meals and meals:
        today_name = today.strftime("%A")
        today_meals = [_serialize_meal(m) for m in meals if m.day_of_week == today_name]

    favorites = [_serialize_meal(m) for m in meals if m.is_favorite]

    return {
        "has_plan": True,
        "plan": {
            "id": plan.id,
            "title": plan.title,
            "dietary_type": plan.dietary_type,
            "week_start_date": plan.week_start_date.isoformat(),
            "is_demo_data": plan.is_demo_data,
        },
        "today_meals": today_meals,
        "weekly_meals": [_serialize_meal(m) for m in meals],
        "favorites": favorites,
        "grocery_list": plan.grocery_items or [],
        "protein_suggestions": PROTEIN_RICH_SUGGESTIONS,
        "fibre_suggestions": FIBRE_RICH_SUGGESTIONS,
    }


@router.post("/generate")
def generate_meal_plan(
    payload: NutritionGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = current_user.profile
    diet_pref = payload.dietary_preference or (profile.dietary_preference if profile else "vegetarian") or "vegetarian"
    allergies = payload.allergies if payload.allergies is not None else (profile.allergies if profile else [])

    # Deactivate old plans
    db.query(NutritionPlan).filter(
        NutritionPlan.user_id == current_user.id,
        NutritionPlan.is_active == True,
    ).update({"is_active": False})

    monday = date.today() - timedelta(days=date.today().weekday())
    planned_meals = pick_weekly_meals(diet_pref, allergies, monday)
    grocery = build_grocery_list(planned_meals)

    plan = NutritionPlan(
        user_id=current_user.id,
        title=f"Personalized {diet_pref.replace('_', '-').title()} Weekly Plan",
        dietary_type=diet_pref,
        week_start_date=monday,
        grocery_items=grocery,
        is_active=True,
        is_demo_data=False,
    )
    db.add(plan)
    db.flush()

    for m in planned_meals:
        db.add(MealRecord(
            user_id=current_user.id,
            plan_id=plan.id,
            meal_date=m["meal_date"],
            day_of_week=m["day_of_week"],
            meal_slot=m["meal_slot"],
            meal_name=m["meal_name"],
            description=m["description"],
            ingredients=m["ingredients"],
            protein_grams=m["protein_grams"],
            fibre_grams=m["fibre_grams"],
            prep_time_minutes=m["prep_time_minutes"],
            tags=m["tags"],
            is_completed=False,
            is_favorite=False,
            is_demo_data=False,
        ))

    db.commit()
    return {"message": "Weekly meal plan generated.", "plan_id": plan.id}


@router.post("/meals/{meal_id}/toggle-complete")
def toggle_meal_complete(
    meal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    meal = db.query(MealRecord).filter(MealRecord.id == meal_id, MealRecord.user_id == current_user.id).first()
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found.")
    meal.is_completed = not meal.is_completed
    db.commit()
    return {"id": meal.id, "is_completed": meal.is_completed}


@router.post("/meals/{meal_id}/toggle-favorite")
def toggle_meal_favorite(
    meal_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    meal = db.query(MealRecord).filter(MealRecord.id == meal_id, MealRecord.user_id == current_user.id).first()
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found.")
    meal.is_favorite = not meal.is_favorite
    db.commit()
    return {"id": meal.id, "is_favorite": meal.is_favorite}


@router.post("/meals/{meal_id}/replace")
def replace_meal(
    meal_id: int,
    payload: MealReplaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    meal = db.query(MealRecord).filter(MealRecord.id == meal_id, MealRecord.user_id == current_user.id).first()
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found.")

    profile = current_user.profile
    pref = (profile.dietary_preference if profile else "vegetarian") or "vegetarian"
    lib = MEAL_LIBRARY.get(pref, MEAL_LIBRARY["vegetarian"])
    options = lib.get(meal.meal_slot, [])

    chosen = None
    if payload.replacement_name:
        for opt in options:
            if opt["meal_name"].lower() == payload.replacement_name.lower():
                chosen = opt
                break
        if not chosen:
            meal.meal_name = payload.replacement_name.strip()
            meal.description = "Custom meal replacement added by you."
            meal.is_completed = False
            db.commit()
            return {"message": "Meal replaced.", "meal": _serialize_meal(meal)}
    else:
        alternatives = [opt for opt in options if opt["meal_name"] != meal.meal_name]
        if alternatives:
            chosen = alternatives[0]

    if chosen:
        meal.meal_name = chosen["meal_name"]
        meal.description = chosen["description"]
        meal.ingredients = chosen["ingredients"]
        meal.protein_grams = chosen["protein_grams"]
        meal.fibre_grams = chosen["fibre_grams"]
        meal.prep_time_minutes = chosen["prep_time_minutes"]
        meal.tags = chosen["tags"]
        meal.is_completed = False

    db.commit()
    return {"message": "Meal replaced.", "meal": _serialize_meal(meal)}


@router.post("/grocery/{item_index}/toggle")
def toggle_grocery_item(
    item_index: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(NutritionPlan)
        .filter(NutritionPlan.user_id == current_user.id, NutritionPlan.is_active == True)
        .order_by(NutritionPlan.created_at.desc())
        .first()
    )
    if not plan or not plan.grocery_items or item_index < 0 or item_index >= len(plan.grocery_items):
        raise HTTPException(status_code=404, detail="Grocery item not found.")
    items = list(plan.grocery_items)
    items[item_index] = {**items[item_index], "checked": not items[item_index].get("checked", False)}
    plan.grocery_items = items
    db.commit()
    return {"grocery_list": plan.grocery_items}
