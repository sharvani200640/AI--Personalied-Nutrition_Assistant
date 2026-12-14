import urllib.request
import json

url = "http://127.0.0.1:5000/preferences"

data = {
    "diet": "Vegetarian",
    "goal": "Healthy eating",
    "budget": 150,
    "ingredients": ["Rice", "Tomato", "Carrot"]
}

req = urllib.request.Request(
    url,
    data=json.dumps(data).encode("utf-8"),
    headers={"Content-Type": "application/json"},
    method="POST"
)

response = urllib.request.urlopen(req)

print(response.status)
print(response.read().decode())