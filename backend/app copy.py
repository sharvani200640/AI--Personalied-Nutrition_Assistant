from flask import Flask, jsonify, request
import csv
import os

app = Flask(__name__)

feedback_data = []


# Load meal dataset from CSV
def load_meals():

    file_path = os.path.join(
        os.path.dirname(__file__),
        "meals.csv"
    )

    meals = []

    with open(file_path, "r", encoding="utf-8-sig") as file:

        reader = csv.DictReader(file)

        for row in reader:

            allergens = row["Allergens"].strip()

            if allergens.lower() == "none":
                allergens = []
            else:
                allergens = [
                    item.strip().lower()
                    for item in allergens.split(",")
                ]

            diet_value = row["Veg/Non-Veg"].strip().lower()

            diet = (
                "vegetarian"
                if diet_value == "vegetarian"
                else "non-vegetarian"
            )

            meals.append({
                "meal": row["Food"].strip(),
                "price": float(row["Cost_Rs"]),
                "allergens": allergens,
                "diet": diet,
                "category": row["Category"].strip().lower(),
                "goals": ["general health", "energy"],
                "serving": row["Serving"].strip(),
                "calories": float(row["Calories"]),
                "protein": float(row["Protein"]),
                "carbs": float(row["Carbs"]),
                "fat": float(row["Fat"]),
                "ingredients": row["Ingredients"].strip()
            })

    return meals


indian_meals = load_meals()


# Home API
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Personalized Nutrition Assistant Backend is running!"
    })


# Preferences API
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


@app.route("/recommendations", methods=["POST"])
def get_recommendations():

    data = request.get_json()

    # Validate diet
    diet = data.get("diet", "").strip().lower()

    if diet not in ["vegetarian", "non-vegetarian"]:
        return jsonify({"error": "Invalid diet preference"}), 400

    # Validate goal
    goal = data.get("goal", "").strip().lower()

    if not goal:
        return jsonify({"error": "Goal is required"}), 400

    # Validate budget
    try:
        budget = float(data.get("budget", data.get("daily_budget", 0)))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid budget"}), 400

    if budget <= 0:
        return jsonify({"error": "Budget must be greater than zero"}), 400

    # Validate allergies
    allergies = data.get("allergies", [])

    if not isinstance(allergies, list):
        return jsonify({"error": "Allergies must be a list"}), 400

    allergies = [str(item).strip().lower() for item in allergies]

    # Filter meals based on user preferences
    filtered_meals = []
    # Get meals previously rejected by users
    rejected_meals = {
        item["meal"].strip().lower()
        for item in feedback_data
        if item["feedback"] == "rejected"
    }

    for meal in indian_meals:

        # Skip previously rejected meals
        if meal["meal"].strip().lower() in rejected_meals:
            continue

        if meal["diet"] != diet:
            continue
        if any(allergy in meal["allergens"] for allergy in allergies):
            continue

        if goal not in meal["goals"]:
            continue

        filtered_meals.append(meal)

    # Generate daily meal plan without duplicate meals
    categories = ["breakfast", "lunch", "dinner"]

    meal_plan = {}
    selected_meals = []
    used_meals = set()
    total_cost = 0

    for category in categories:

        category_meals = [
            meal for meal in filtered_meals
            if meal["category"] == category
            and meal["meal"] not in used_meals
        ]

        category_meals.sort(key=lambda meal: meal["price"])

        selected_meal = None

        for meal in category_meals:
            if total_cost + meal["price"] <= budget:
                selected_meal = meal
                break

        if selected_meal:

            used_meals.add(selected_meal["meal"])
            total_cost += selected_meal["price"]

            meal_details = {
                "meal": selected_meal["meal"],
                "price": selected_meal["price"],
                "category": selected_meal["category"],
                "goals": selected_meal["goals"],
                "serving": selected_meal["serving"],
                "calories": selected_meal["calories"],
                "protein": selected_meal["protein"],
                "carbs": selected_meal["carbs"],
                "fat": selected_meal["fat"],
                "ingredients": selected_meal["ingredients"]
            }

            meal_plan[category] = meal_details
            selected_meals.append(meal_details)

        else:
            meal_plan[category] = None

    # Identify missing categories
    missing_categories = [
        category for category in categories
        if meal_plan[category] is None
    ]

    remaining_budget = budget - total_cost

    return jsonify({
        "message": "Meal plan generated successfully!",
        "diet": diet,
        "goal": goal,
        "allergies": allergies,
        "daily_budget": budget,
        "meal_plan": meal_plan,
        "recommended_meals": selected_meals,
        "total_cost": total_cost,
        "remaining_budget": remaining_budget,
        "missing_categories": missing_categories,
        "plan_status": "complete" if not missing_categories else "partial"
    })

# Feedback API
@app.route("/feedback", methods=["POST"])
def submit_feedback():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Please provide valid JSON data."
        }), 400

    meal = data.get("meal")
    feedback = data.get("feedback")

    if not isinstance(meal, str) or not meal.strip():
        return jsonify({
            "message": "Please provide a valid meal name."
        }), 400

    if not isinstance(feedback, str) or feedback not in [
        "accepted", "rejected"
    ]:
        return jsonify({
            "message": "Invalid feedback. Use accepted or rejected."
        }), 400

    feedback_data.append({
        "meal": meal.strip(),
        "feedback": feedback
    })

    return jsonify({
        "message": "Feedback submitted successfully!",
        "feedback": feedback_data
    })


# Run Flask application
if __name__ == "__main__":
    app.run(debug=True)