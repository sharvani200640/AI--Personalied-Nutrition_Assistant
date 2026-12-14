from flask import Flask, jsonify, request

app = Flask(__name__)

feedback_data = []


# Sample Indian meal dataset
indian_meals = [
    {
        "meal": "idli and sambar",
        "price": 30,
        "allergens": [],
        "diet": "vegetarian",
        "category": "breakfast",
        "goals": ["general health", "energy"]
    },
    {
        "meal": "vegetable pulao",
        "price": 40,
        "allergens": [],
        "diet": "vegetarian",
        "category": "lunch",
        "goals": ["general health", "energy"]
    },
    {
        "meal": "chapati and vegetable curry",
        "price": 45,
        "allergens": ["gluten"],
        "diet": "vegetarian",
        "category": "dinner",
        "goals": ["general health"]
    },
    {
        "meal": "curd rice",
        "price": 35,
        "allergens": ["dairy"],
        "diet": "vegetarian",
        "category": "lunch",
        "goals": ["general health"]
    },
    {
        "meal": "dal and rice",
        "price": 40,
        "allergens": [],
        "diet": "vegetarian",
        "category": "lunch",
        "goals": ["general health", "energy"]
    },
    {
        "meal": "egg dosa",
        "price": 40,
        "allergens": ["eggs"],
        "diet": "non-vegetarian",
        "category": "breakfast",
        "goals": ["general health", "energy"]
    },
    {
        "meal": "chicken rice",
        "price": 70,
        "allergens": [],
        "diet": "non-vegetarian",
        "category": "lunch",
        "goals": ["general health", "energy"]
    }
]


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


# Meal Recommendation API
@app.route("/recommendations", methods=["POST"])
def recommendations():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Please provide valid JSON data."
        }), 400

    # Validate diet
    diet = data.get("diet", "vegetarian")

    if not isinstance(diet, str):
        return jsonify({
            "message": "Diet must be a text value."
        }), 400

    diet = diet.lower().strip()

    if diet not in ["vegetarian", "non-vegetarian"]:
        return jsonify({
            "message": "Invalid diet. Choose vegetarian or non-vegetarian."
        }), 400

    # Validate goal
    goal = data.get("goal", "general health")

    if not isinstance(goal, str):
        return jsonify({
            "message": "Goal must be a text value."
        }), 400

    goal = goal.lower().strip()

    allowed_goals = ["general health", "energy"]

    if goal not in allowed_goals:
        return jsonify({
            "message": "Invalid goal. Choose general health or energy."
        }), 400

    # Validate allergies
    allergies = data.get("allergies", [])

    if not isinstance(allergies, list):
        return jsonify({
            "message": "Allergies must be provided as a list."
        }), 400

    if not all(isinstance(a, str) for a in allergies):
        return jsonify({
            "message": "Each allergy must be a text value."
        }), 400

    allergies = [a.lower().strip() for a in allergies]

    # Validate budget
    budget_value = data.get("budget", 150)

    if isinstance(budget_value, bool):
        return jsonify({
            "message": "Budget must be a valid number."
        }), 400

    try:
        budget = float(budget_value)
    except (TypeError, ValueError):
        return jsonify({
            "message": "Budget must be a valid number."
        }), 400

    if budget <= 0 or budget == float("inf") or budget != budget:
        return jsonify({
            "message": "Budget must be a finite number greater than zero."
        }), 400

    # Validate meal category if provided
    category = data.get("category")

    if category is not None:
        if not isinstance(category, str):
            return jsonify({
                "message": "Category must be a text value."
            }), 400

        category = category.lower().strip()

        if category not in ["breakfast", "lunch", "dinner"]:
            return jsonify({
                "message": "Choose breakfast, lunch or dinner."
            }), 400

    # Filter meals based on user preferences
    matching_meals = []

    for meal in indian_meals:

        allergy_match = any(
            allergy in meal["allergens"]
            for allergy in allergies
        )

        diet_match = meal["diet"] == diet
        goal_match = goal in meal["goals"]

        category_match = (
            category is None or meal["category"] == category
        )

        if (
            not allergy_match
            and diet_match
            and goal_match
            and category_match
        ):
            matching_meals.append(meal)

    # Generate daily meal plan
    meal_plan = {
        "breakfast": None,
        "lunch": None,
        "dinner": None
    }

    total_cost = 0
    recommended_meals = []

    categories = (
        [category] if category else
        ["breakfast", "lunch", "dinner"]
    )

    # Select one affordable meal for each category
    for meal_category in categories:

        category_meals = [
            meal for meal in matching_meals
            if meal["category"] == meal_category
        ]

        affordable_meals = [
            meal for meal in category_meals
            if meal["price"] <= budget - total_cost
        ]

        if affordable_meals:

            selected_meal = min(
                affordable_meals,
                key=lambda meal: meal["price"]
            )

            meal_details = {
                "meal": selected_meal["meal"],
                "price": selected_meal["price"],
                "category": selected_meal["category"],
                "goals": selected_meal["goals"]
            }

            meal_plan[meal_category] = meal_details
            recommended_meals.append(meal_details)

            total_cost += selected_meal["price"]

    # Identify missing categories
    missing_categories = [
        meal_category
        for meal_category in categories
        if meal_plan[meal_category] is None
    ]

    # Return recommendations
    return jsonify({
        "message": "Meal plan generated successfully!",
        "diet": diet,
        "goal": goal,
        "daily_budget": budget,
        "allergies": allergies,
        "meal_plan": meal_plan,
        "recommended_meals": recommended_meals,
        "missing_categories": missing_categories,
        "total_cost": total_cost,
        "remaining_budget": budget - total_cost,
        "plan_status": (
            "complete" if not missing_categories else "partial"
        )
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