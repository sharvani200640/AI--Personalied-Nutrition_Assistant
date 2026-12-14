"use strict";

/*
    NutriAI Frontend
    Connected to Flask backend:
    http://127.0.0.1:5000

    Backend APIs used:
    POST /recommendations
    POST /feedback
*/

const API_BASE = "http://127.0.0.1:5000";


// ========================================================
// BASIC HELPERS
// ========================================================

const $ = (selector) => document.querySelector(selector);


function store(key, value) {
    localStorage.setItem(
        key,
        JSON.stringify(value)
    );
}


function read(key, fallback = null) {

    try {

        const value = localStorage.getItem(key);

        if (!value) {
            return fallback;
        }

        return JSON.parse(value);

    } catch (error) {

        console.error(
            "Local storage error:",
            error
        );

        return fallback;
    }
}


// ========================================================
// TOAST MESSAGE
// ========================================================

function toast(message) {

    const element = $("#toast");

    if (!element) {
        console.log(message);
        return;
    }

    element.textContent = message;

    element.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {

        element.classList.remove("show");

    }, 3000);
}


// ========================================================
// FLASK API FUNCTION
// ========================================================

async function api(path, payload) {

    const response = await fetch(
        API_BASE + path,
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(payload)
        }
    );


    const data = await response.json();


    if (!response.ok) {

        throw new Error(
            data.error ||
            data.message ||
            `API error ${response.status}`
        );
    }


    return data;
}


// ========================================================
// FRONTEND GOAL NAMES
// ========================================================

const GOALS = {

    weight_loss:
        "Weight loss",

    maintain:
        "Maintain weight",

    muscle_gain:
        "Muscle gain",

    diabetic:
        "Balanced choices",

    "general health":
        "General health",

    "high protein":
        "High protein",

    energy:
        "Energy",

    "balanced nutrition":
        "Balanced nutrition"
};


// ========================================================
// CONVERT FRONTEND GOAL TO BACKEND GOAL
// ========================================================

function convertGoal(goal) {

    const mapping = {

        weight_loss:
            "general health",

        maintain:
            "balanced nutrition",

        muscle_gain:
            "high protein",

        diabetic:
            "balanced nutrition"
    };


    return mapping[goal] || goal;
}


// ========================================================
// CONVERT FRONTEND DIET TO BACKEND DIET
// ========================================================

function convertDiet(diet) {

    const value = String(diet || "")
        .trim()
        .toLowerCase();


    /*
        Backend currently understands only:

        vegetarian
        non-vegetarian

        Therefore vegan/egg are temporarily mapped.
    */

    if (
        value === "veg" ||
        value === "vegetarian" ||
        value === "vegan"
    ) {

        return "vegetarian";
    }


    if (
        value === "nonveg" ||
        value === "non-veg" ||
        value === "non-vegetarian" ||
        value === "egg"
    ) {

        return "non-vegetarian";
    }


    return value;
}


// ========================================================
// NORMALIZE ALLERGIES
// ========================================================

function normalizeAllergies(allergies) {

    if (!Array.isArray(allergies)) {
        return [];
    }


    return allergies.map(allergy =>

        String(allergy)
            .trim()
            .toLowerCase()
    );
}


// ========================================================
// NORMALIZE INGREDIENTS
// ========================================================

function normalizeIngredients(ingredients) {

    if (Array.isArray(ingredients)) {

        return ingredients;
    }


    if (typeof ingredients === "string") {

        return ingredients
            .split(",")
            .map(item => item.trim())
            .filter(Boolean);
    }


    return [];
}


// ========================================================
// NORMALIZE MEAL FROM BACKEND
// ========================================================

function normalizeMeal(meal) {

    return {

        name:
            String(
                meal.name ??
                meal.meal ??
                "Unnamed meal"
            ),

        type:
            String(
                meal.type ??
                meal.category ??
                "Meal"
            ),

        cal:
            Number(
                meal.cal ??
                meal.calories ??
                0
            ),

        protein:
            Number(
                meal.protein ??
                0
            ),

        carbs:
            Number(
                meal.carbs ??
                0
            ),

        fat:
            Number(
                meal.fat ??
                0
            ),

        cost:
            Number(
                meal.cost ??
                meal.price ??
                0
            ),

        diet:
            String(
                meal.diet ??
                "unknown"
            ),

        cuisine:
            String(
                meal.cuisine ??
                "any"
            ),

        allergens:
            Array.isArray(meal.allergens)
                ? meal.allergens
                : [],

        ingredients:
            normalizeIngredients(
                meal.ingredients
            ),

        serving:
            String(
                meal.serving ??
                ""
            )
    };
}


// ========================================================
// ESCAPE HTML
// ========================================================

function escapeHTML(value) {

    return String(value).replace(

        /[&<>"']/g,

        character => ({

            "&": "&amp;",

            "<": "&lt;",

            ">": "&gt;",

            '"': "&quot;",

            "'": "&#39;"

        })[character]
    );
}


// ========================================================
// PROFILE PAGE
// ========================================================

const profileForm = $("#profileForm");


if (profileForm) {

    const savedProfile = read(
        "profile"
    );


    // --------------------------------------------
    // LOAD PREVIOUSLY SAVED PROFILE
    // --------------------------------------------

    if (savedProfile) {

        const fields = [

            "name",
            "age",
            "gender",
            "height",
            "weight",
            "activity",
            "goal",
            "diet",
            "cuisine",
            "budget"
        ];


        for (const key of fields) {

            const element =
                document.getElementById(key);


            if (
                element &&
                savedProfile[key] != null
            ) {

                element.value =
                    savedProfile[key];
            }
        }


        document.querySelectorAll(
            '#allergies input[type="checkbox"]'
        ).forEach(element => {

            element.checked =
                (
                    savedProfile.allergies || []
                ).includes(element.value);
        });
    }


    // --------------------------------------------
    // SAVE PROFILE
    // --------------------------------------------

    profileForm.addEventListener(
        "submit",

        event => {

            event.preventDefault();


            if (
                !profileForm.reportValidity()
            ) {

                return;
            }


            const profile = {

                name:
                    $("#name")?.value.trim()
                    || "",

                age:
                    Number(
                        $("#age")?.value
                    ),

                gender:
                    $("#gender")?.value
                    || "",

                height:
                    Number(
                        $("#height")?.value
                    ),

                weight:
                    Number(
                        $("#weight")?.value
                    ),

                activity:
                    $("#activity")?.value
                    || "",

                goal:
                    $("#goal")?.value
                    || "",

                diet:
                    $("#diet")?.value
                    || "",

                cuisine:
                    $("#cuisine")?.value
                    || "any",

                budget:
                    Number(
                        $("#budget")?.value
                    ),

                allergies: [

                    ...document.querySelectorAll(
                        '#allergies input:checked'
                    )

                ].map(
                    element =>
                        element.value
                            .trim()
                            .toLowerCase()
                )
            };


            if (!profile.name) {

                toast(
                    "Please enter your name"
                );

                return;
            }


            if (
                !profile.budget ||
                profile.budget <= 0
            ) {

                toast(
                    "Please enter a valid budget"
                );

                return;
            }


            store(
                "profile",
                profile
            );


            /*
                Go to recommendation page.

                Make sure your actual file is named:
                recommendations.html
            */

            window.location.assign(
                "recommendations.html"
            );
        }
    );
}


// ========================================================
// CURRENT RECOMMENDATIONS
// ========================================================

let currentMeals = [];


// ========================================================
// LOAD RECOMMENDATIONS FROM FLASK
// ========================================================

async function loadMeals() {

    const container =
        $("#mealContainer");

    const profile =
        read("profile");


    if (!container) {

        return;
    }


    if (!profile) {

        container.innerHTML = `

            <div class="card empty">

                No profile saved yet.

                <p>

                    <a
                        class="btn"
                        href="profile.html"
                    >
                        Create Profile
                    </a>

                </p>

            </div>
        `;

        return;
    }


    // --------------------------------------------
    // GREETING
    // --------------------------------------------

    const greeting =
        $("#greeting");


    if (greeting) {

        greeting.textContent =

            `Hi ${profile.name}, here are meals selected for your preferences.`;
    }


    // --------------------------------------------
    // PROFILE SUMMARY
    // --------------------------------------------

    const summary =
        $("#summary");


    if (summary) {

        const summaryItems = [

            GOALS[profile.goal]
                || profile.goal,

            profile.diet,

            `₹${profile.budget} daily budget`
        ];


        if (
            profile.allergies &&
            profile.allergies.length
        ) {

            summaryItems.push(

                `Avoid: ${profile.allergies.join(", ")}`
            );
        }


        summary.innerHTML =

            summaryItems

                .map(
                    item =>
                        `<span class="pill">${escapeHTML(item)}</span>`
                )

                .join("");
    }


    container.innerHTML = `

        <div class="card">

            Finding personalized meals...

        </div>
    `;


    // ====================================================
    // PREPARE DATA FOR FLASK
    // ====================================================

    const backendProfile = {

        diet:
            convertDiet(
                profile.diet
            ),

        goal:
            convertGoal(
                profile.goal
            ),

        budget:
            Number(
                profile.budget
            ),

        allergies:
            normalizeAllergies(
                profile.allergies
            )
    };


    console.log(
        "Sending to Flask:",
        backendProfile
    );


    // ====================================================
    // CALL FLASK
    // ====================================================

    try {

        const response =
            await api(
                "/recommendations",
                backendProfile
            );


        console.log(
            "Flask response:",
            response
        );


        const rawMeals =
            response.recommended_meals;


        if (
            !Array.isArray(rawMeals)
        ) {

            throw new Error(
                "Backend did not return recommended_meals"
            );
        }


        const meals =
            rawMeals.map(
                normalizeMeal
            );


        currentMeals =
            meals;


        store(
            "lastMeals",

            meals.map(
                meal => meal.name
            )
        );


        if (!meals.length) {

            container.innerHTML = `

                <div class="card empty">

                    No suitable meals were found.

                    Try increasing your budget
                    or changing your preferences.

                </div>
            `;

            return;
        }


        renderMeals(
            meals,
            profile,
            response
        );


    } catch (error) {

        console.error(
            "Flask connection error:",
            error
        );


        container.innerHTML = `

            <div class="card empty">

                <h3>
                    Could not connect to the backend
                </h3>

                <p>
                    Make sure Flask is running at:
                </p>

                <p>
                    <strong>
                        http://127.0.0.1:5000
                    </strong>
                </p>

                <p>
                    Error:
                    ${escapeHTML(error.message)}
                </p>

            </div>
        `;


        toast(
            "Backend connection failed"
        );
    }
}


// ========================================================
// RENDER RECOMMENDED MEALS
// ========================================================

function renderMeals(
    meals,
    profile,
    backendResponse
) {

    const container =
        $("#mealContainer");


    if (!container) {

        return;
    }


    container.replaceChildren();


    // --------------------------------------------
    // BACKEND CONNECTION MESSAGE
    // --------------------------------------------

    const note =
        document.createElement("p");


    note.className =
        "note";


    note.textContent =
        "Recommendations received from Flask backend.";


    container.append(note);


    // --------------------------------------------
    // TOTAL COST
    // --------------------------------------------

    if (
        backendResponse &&
        backendResponse.total_cost != null
    ) {

        const costSummary =
            document.createElement("div");


        costSummary.className =
            "card";


        costSummary.innerHTML = `

            <strong>
                Daily meal plan cost:
            </strong>

            ₹${Number(
                backendResponse.total_cost
            ).toFixed(0)}

            &nbsp; | &nbsp;

            <strong>
                Remaining budget:
            </strong>

            ₹${Number(
                backendResponse.remaining_budget
            ).toFixed(0)}
        `;


        container.append(
            costSummary
        );
    }


    // --------------------------------------------
    // MEAL GROUPS
    // --------------------------------------------

    const groups = [

        "Breakfast",
        "Lunch",
        "Snack",
        "Dinner"
    ];


    for (
        const group of groups
    ) {

        const groupMeals =
            meals.filter(

                meal =>
                    meal.type
                        .toLowerCase()
                    ===
                    group
                        .toLowerCase()
            );


        if (
            !groupMeals.length
        ) {

            continue;
        }


        const section =
            document.createElement(
                "section"
            );


        section.className =
            "meal-group";


        const title =
            document.createElement(
                "h2"
            );


        title.textContent =
            group;


        section.append(
            title
        );


        const grid =
            document.createElement(
                "div"
            );


        grid.className =
            "meals";


        // ----------------------------------------
        // CREATE EACH MEAL CARD
        // ----------------------------------------

        for (
            const meal of groupMeals
        ) {

            const card =
                document.createElement(
                    "article"
                );


            card.className =
                "card meal";


            const ingredients =
                meal.ingredients.length

                    ? meal.ingredients
                        .map(escapeHTML)
                        .join(", ")

                    : "Not provided";


            card.innerHTML = `

                <span class="type">

                    ${escapeHTML(group)}

                </span>


                <h3>

                    ${escapeHTML(meal.name)}

                </h3>


                ${
                    meal.serving

                    ? `

                    <p>

                        <strong>
                            Serving:
                        </strong>

                        ${escapeHTML(
                            meal.serving
                        )}

                    </p>

                    `

                    : ""
                }


                <div class="macros">

                    <div>

                        <b>
                            ${meal.cal}
                        </b>

                        kcal

                    </div>


                    <div>

                        <b>
                            ${meal.protein} g
                        </b>

                        Protein

                    </div>


                    <div>

                        <b>
                            ${meal.carbs} g
                        </b>

                        Carbs

                    </div>


                    <div>

                        <b>
                            ${meal.fat} g
                        </b>

                        Fat

                    </div>

                </div>


                <div class="ingredients">

                    <strong>
                        Ingredients:
                    </strong>

                    ${ingredients}

                </div>


                <div class="price">

                    ₹${meal.cost}
                    estimated

                </div>


                <div
                    class="sub-result"
                    role="status"
                ></div>


                <div class="meal-actions">

                    <button
                        type="button"
                        class="btn small secondary substitute"
                    >

                        Substitute

                    </button>


                    <button
                        type="button"
                        class="btn small secondary like"
                    >

                        👍 Like

                    </button>


                    <button
                        type="button"
                        class="btn small secondary dislike"
                    >

                        👎 Dislike

                    </button>

                </div>
            `;


            // ------------------------------------
            // SUBSTITUTE
            // ------------------------------------

            card
                .querySelector(
                    ".substitute"
                )
                .addEventListener(
                    "click",

                    () =>
                        substitute(
                            card,
                            meal,
                            profile
                        )
                );


            // ------------------------------------
            // LIKE
            // ------------------------------------

            card
                .querySelector(
                    ".like"
                )
                .addEventListener(
                    "click",

                    () =>
                        quickFeedback(
                            meal,
                            "accepted"
                        )
                );


            // ------------------------------------
            // DISLIKE
            // ------------------------------------

            card
                .querySelector(
                    ".dislike"
                )
                .addEventListener(
                    "click",

                    () =>
                        quickFeedback(
                            meal,
                            "rejected"
                        )
                );


            grid.append(
                card
            );
        }


        section.append(
            grid
        );


        container.append(
            section
        );
    }
}


// ========================================================
// SAVE FEEDBACK LOCALLY
// ========================================================

function saveLocalFeedback(
    feedback
) {

    const items =
        read(
            "feedbackList",
            []
        );


    items.push(
        feedback
    );


    store(
        "feedbackList",
        items
    );
}


// ========================================================
// SEND FEEDBACK TO FLASK
// ========================================================

async function sendFeedback(
    feedback
) {

    try {

        const response =
            await api(
                "/feedback",
                {
                    meal:
                        feedback.meal,

                    feedback:
                        feedback.feedback
                }
            );


        console.log(
            "Feedback response:",
            response
        );


        saveLocalFeedback(
            feedback
        );


        return true;


    } catch (error) {

        console.error(
            "Feedback API error:",
            error
        );


        saveLocalFeedback(
            feedback
        );


        return false;
    }
}


// ========================================================
// QUICK LIKE / DISLIKE
// ========================================================

async function quickFeedback(
    meal,
    feedbackType
) {

    const feedback = {

        meal:
            meal.name,

        feedback:
            feedbackType,

        rating:
            feedbackType === "accepted"
                ? 5
                : 1,

        comments:
            feedbackType === "accepted"
                ? "Liked"
                : "Disliked",

        time:
            Date.now()
    };


    const sent =
        await sendFeedback(
            feedback
        );


    if (
        feedbackType === "accepted"
    ) {

        toast(
            sent
                ? "Meal liked! Feedback sent to backend."
                : "Meal liked! Saved locally."
        );

    } else {

        toast(
            sent
                ? "Meal disliked. It will be avoided in future recommendations."
                : "Meal disliked. Saved locally."
        );
    }
}


// ========================================================
// INGREDIENT SUBSTITUTION
// ========================================================

function substitute(
    card,
    meal,
    profile
) {

    const box =
        card.querySelector(
            ".sub-result"
        );


    if (!box) {
        return;
    }


    box.style.display =
        "block";


    const swaps = {

        "paneer":
            "Tofu",

        "wheat chapati":
            "Jowar roti",

        "wheat roti":
            "Jowar roti",

        "rice":
            "Millets",

        "ragi flour":
            "Oat flour",

        "poha":
            "Quinoa",

        "chicken":
            "Soya chunks",

        "eggs":
            "Tofu scramble",

        "curd":
            "Plant-based curd",

        "white rice":
            "Brown rice"
    };


    let foundIngredient =
        null;


    let replacement =
        null;


    for (
        const ingredient
        of meal.ingredients
    ) {

        const normalized =
            ingredient
                .trim()
                .toLowerCase();


        if (
            swaps[normalized]
        ) {

            foundIngredient =
                ingredient;

            replacement =
                swaps[normalized];

            break;
        }
    }


    if (
        foundIngredient &&
        replacement
    ) {

        box.textContent =

            `Suggested alternative: replace ${foundIngredient} with ${replacement}.`;

    } else {

        box.textContent =

            "No predefined substitute is available for this meal.";
    }
}


// ========================================================
// REFRESH RECOMMENDATIONS
// ========================================================

const refresh =
    $("#refreshMeals");


if (refresh) {

    refresh.addEventListener(
        "click",
        loadMeals
    );
}


// ========================================================
// AUTOMATICALLY LOAD RECOMMENDATIONS PAGE
// ========================================================

if (
    $("#mealContainer")
) {

    loadMeals();
}


// ========================================================
// FEEDBACK HISTORY
// ========================================================

function renderHistory() {

    const element =
        $("#feedbackHistory");


    if (!element) {

        return;
    }


    element.replaceChildren();


    const items =
        read(
            "feedbackList",
            []
        )
        .slice(-5)
        .reverse();


    if (!items.length) {

        element.textContent =
            "No feedback submitted yet.";

        return;
    }


    for (
        const feedback
        of items
    ) {

        const div =
            document.createElement(
                "div"
            );


        div.className =
            "feedback-entry";


        const title =
            document.createElement(
                "strong"
            );


        title.textContent =

            `${feedback.meal} — ${
                feedback.feedback ===
                "accepted"

                    ? "Liked"

                    : "Disliked"
            }`;


        const small =
            document.createElement(
                "small"
            );


        small.textContent =

            ` ${new Date(
                feedback.time
            ).toLocaleDateString()} · ${
                feedback.comments ||
                "No comment"
            }`;


        div.append(
            title,
            document.createElement(
                "br"
            ),
            small
        );


        element.append(
            div
        );
    }
}


// ========================================================
// FULL FEEDBACK FORM
// ========================================================

const feedbackForm =
    $("#feedbackForm");


if (feedbackForm) {

    const mealSelect =
        $("#mealSelect");


    // --------------------------------------------
    // ADD PREVIOUSLY RECOMMENDED MEALS
    // --------------------------------------------

    if (mealSelect) {

        for (
            const name
            of read(
                "lastMeals",
                []
            )
        ) {

            const option =
                document.createElement(
                    "option"
                );


            option.value =
                name;


            option.textContent =
                name;


            mealSelect.append(
                option
            );
        }
    }


    // --------------------------------------------
    // SUBMIT FEEDBACK FORM
    // --------------------------------------------

    feedbackForm.addEventListener(
        "submit",

        async event => {

            event.preventDefault();


            const rating =
                feedbackForm.querySelector(
                    'input[name="rating"]:checked'
                );


            const ratingError =
                $("#ratingError");


            if (ratingError) {

                ratingError.hidden =
                    Boolean(rating);
            }


            if (!rating) {

                return;
            }


            if (
                !mealSelect ||
                !mealSelect.value
            ) {

                toast(
                    "Please select a meal"
                );

                return;
            }


            const numericRating =
                Number(
                    rating.value
                );


            /*
                Backend only accepts:
                accepted / rejected

                Ratings 4-5 = accepted
                Ratings 1-3 = rejected
            */

            const feedbackType =

                numericRating >= 4

                    ? "accepted"

                    : "rejected";


            const comments =
                $("#comments")
                    ?.value
                    .trim()
                || "";


            const feedback = {

                meal:
                    mealSelect.value,

                feedback:
                    feedbackType,

                rating:
                    numericRating,

                comments:
                    comments,

                time:
                    Date.now()
            };


            await sendFeedback(
                feedback
            );


            feedbackForm.reset();


            toast(
                "Thank you for your feedback!"
            );


            renderHistory();
        }
    );


    renderHistory();
}