from flask import Flask, jsonify, request
from flask_cors import CORS
import csv
import os

app = Flask(__name__)

CORS(app)

# Temporary feedback storage
# Later we can replace this with SQLite
feedback_data = []


# =========================================================
# LOAD MEAL DATASET
# =========================================================

def load_meals():

    file_path = os.path.join(
        os.path.dirname(__file__),
        "meals.csv"
    )

    meals = []

    with open(file_path, "r", encoding="utf-8-sig") as file:

        reader = csv.DictReader(file)

        for row in reader:

            # ---------- Allergens ----------
            allergens = row["Allergens"].strip()

            if allergens.lower() == "none":
                allergens = []
            else:
                allergens = [
                    item.strip().lower()
                    for item in allergens.split(",")
                ]

            # ---------- Diet ----------
            diet_value = row["Veg/Non-Veg"].strip().lower()

            if diet_value == "vegetarian":
                diet = "vegetarian"
            else:
                diet = "non-vegetarian"

            # ---------- Store meal ----------
            meals.append({
                "meal": row["Food"].strip(),
                "price": float(row["Cost_Rs"]),
                "allergens": allergens,
                "diet": diet,
                "category": row["Category"].strip().lower(),
                "serving": row["Serving"].strip(),
                "calories": float(row["Calories"]),
                "protein": float(row["Protein"]),
                "carbs": float(row["Carbs"]),
                "fat": float(row["Fat"]),
                "ingredients": row["Ingredients"].strip()
            })

    return meals


# Load CSV once when server starts
indian_meals = load_meals()


# =========================================================
# GOAL-BASED RECOMMENDATION SCORE
# =========================================================

def get_goal_score(meal, goal):

    if goal == "high protein":
        return meal["protein"]

    elif goal == "energy":
        return meal["calories"]

    elif goal in ["general health", "balanced nutrition"]:

        return (
            meal["protein"]
            + meal["carbs"]
            + meal["fat"]
            + meal["calories"] / 10
        )

    return 0


# =========================================================
# HOME API
# =========================================================

@app.route("/", methods=["GET"])
def home():

    return jsonify({
        "message":
        "Personalized Nutrition Assistant Backend is running!"
    })


# =========================================================
# USER PREFERENCES API
# =========================================================

@app.route("/preferences", methods=["POST"])
def save_preferences():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):

        return jsonify({
            "message": "Please provide valid JSON data."
        }), 400

    return jsonify({
        "message": "User preferences received successfully!",
        "preferences": data
    })


# =========================================================
# RECOMMENDATION API
# =========================================================

@app.route("/recommendations", methods=["POST"])
def get_recommendations():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):

        return jsonify({
            "error": "Please provide valid user data."
        }), 400


    # -----------------------------------------------------
    # DIET
    # -----------------------------------------------------

    diet = data.get("diet", "").strip().lower()

    if diet not in [
        "vegetarian",
        "non-vegetarian"
    ]:

        return jsonify({
            "error": "Invalid diet preference"
        }), 400


    # -----------------------------------------------------
    # GOAL
    # -----------------------------------------------------

    goal = data.get(
        "goal",
        "general health"
    ).strip().lower()

    valid_goals = [
        "general health",
        "high protein",
        "energy",
        "balanced nutrition"
    ]

    if goal not in valid_goals:

        return jsonify({
            "error": "Invalid goal preference"
        }), 400


    # -----------------------------------------------------
    # BUDGET
    # -----------------------------------------------------

    try:

        budget = float(
            data.get(
                "budget",
                data.get("daily_budget", 0)
            )
        )

    except (ValueError, TypeError):

        return jsonify({
            "error": "Invalid budget"
        }), 400


    if budget <= 0:

        return jsonify({
            "error":
            "Budget must be greater than zero"
        }), 400


    # -----------------------------------------------------
    # ALLERGIES
    # -----------------------------------------------------

    allergies = data.get("allergies", [])

    if not isinstance(allergies, list):

        return jsonify({
            "error":
            "Allergies must be a list"
        }), 400


    allergies = [
        str(item).strip().lower()
        for item in allergies
    ]


    # =====================================================
    # GET PREVIOUSLY REJECTED MEALS
    # =====================================================

    rejected_meals = {

        item["meal"].strip().lower()

        for item in feedback_data

        if item["feedback"] == "rejected"
    }


    # =====================================================
    # FILTER MEALS
    # =====================================================

    filtered_meals = []

    for meal in indian_meals:

        # Avoid rejected meals
        if meal["meal"].strip().lower() in rejected_meals:
            continue

        # Check diet
        if meal["diet"] != diet:
            continue

        # Check allergies
        if any(
            allergy in meal["allergens"]
            for allergy in allergies
        ):
            continue

        filtered_meals.append(meal)


    # =====================================================
    # GENERATE DAILY MEAL PLAN
    # =====================================================

    categories = [
        "breakfast",
        "lunch",
        "dinner"
    ]

    meal_plan = {}

    selected_meals = []

    used_meals = set()

    total_cost = 0


    for category in categories:

        category_meals = [

            meal

            for meal in filtered_meals

            if meal["category"] == category

            and meal["meal"] not in used_meals
        ]


        # Sort according to goal
        category_meals.sort(

            key=lambda meal:
            get_goal_score(meal, goal),

            reverse=True
        )


        selected_meal = None


        # Find meal within remaining budget
        for meal in category_meals:

            if total_cost + meal["price"] <= budget:

                selected_meal = meal
                break


        if selected_meal:

            used_meals.add(
                selected_meal["meal"]
            )

            total_cost += selected_meal["price"]


            meal_details = {

                "meal":
                selected_meal["meal"],

                "price":
                selected_meal["price"],

                "category":
                selected_meal["category"],

                "matched_goal":
                goal,

                "recommendation_score":
                get_goal_score(
                    selected_meal,
                    goal
                ),

                "serving":
                selected_meal["serving"],

                "calories":
                selected_meal["calories"],

                "protein":
                selected_meal["protein"],

                "carbs":
                selected_meal["carbs"],

                "fat":
                selected_meal["fat"],

                "ingredients":
                selected_meal["ingredients"]
            }


            meal_plan[category] = meal_details

            selected_meals.append(
                meal_details
            )

        else:

            meal_plan[category] = None


    # =====================================================
    # CHECK MISSING MEALS
    # =====================================================

    missing_categories = [

        category

        for category in categories

        if meal_plan[category] is None
    ]


    remaining_budget = budget - total_cost


    # =====================================================
    # SEND RESULT TO FRONTEND
    # =====================================================

    return jsonify({

        "message":
        "Meal plan generated successfully!",

        "diet":
        diet,

        "goal":
        goal,

        "allergies":
        allergies,

        "daily_budget":
        budget,

        "meal_plan":
        meal_plan,

        "recommended_meals":
        selected_meals,

        "total_cost":
        total_cost,

        "remaining_budget":
        remaining_budget,

        "missing_categories":
        missing_categories,

        "plan_status":
        "complete"
        if not missing_categories
        else "partial"
    })


# =========================================================
# FEEDBACK API
# =========================================================

@app.route("/feedback", methods=["POST"])
def submit_feedback():

    data = request.get_json(silent=True)


    if not isinstance(data, dict):

        return jsonify({
            "message":
            "Please provide valid JSON data."
        }), 400


    meal = data.get("meal")

    feedback = data.get("feedback")


    # Validate meal
    if not isinstance(meal, str) or not meal.strip():

        return jsonify({
            "message":
            "Please provide a valid meal name."
        }), 400


    # Validate feedback
    if feedback not in [
        "accepted",
        "rejected"
    ]:

        return jsonify({
            "message":
            "Invalid feedback. Use accepted or rejected."
        }), 400


    # Store feedback
    feedback_data.append({

        "meal":
        meal.strip(),

        "feedback":
        feedback
    })


    return jsonify({

        "message":
        "Feedback submitted successfully!",

        "feedback":
        feedback_data
    })


# =========================================================
# RUN FLASK APPLICATION
# =========================================================

if __name__ == "__main__":

    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )