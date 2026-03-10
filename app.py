from flask import Flask, render_template, request, jsonify
import os
from openai import OpenAI

app = Flask(__name__)

# ─────────────────────────────────────────────────────────────────
#  Add your StepFun API key on Render:
#  Dashboard → Your Service → Environment → Add Variable
#  Key:   STEPFUN_API_KEY
#  Value: your actual key from platform.stepfun.com
# ─────────────────────────────────────────────────────────────────
STEPFUN_API_KEY = os.environ.get("STEPFUN_API_KEY", "")

client = OpenAI(
    api_key=STEPFUN_API_KEY if STEPFUN_API_KEY else "placeholder",
    base_url="https://api.stepfun.com/v1"
)

# In-memory store — None means "not yet received from ESP32"
latest_data = {
    "mq135": None, "mq4":  None,
    "hum":   None, "temp": None,
    "r":     None, "g":    None, "b": None,
    "ai_analysis": "Waiting for sensor data..."
}


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/update', methods=['POST'])
def update():
    """ESP32 posts its JSON readings here every 5 seconds."""
    global latest_data
    incoming = request.get_json(silent=True)
    if not incoming:
        return "Bad Request: no JSON body", 400
    latest_data.update(incoming)
    print(f"[ESP32] {incoming}", flush=True)  # visible in Render logs
    return "OK", 200


@app.route('/get_data')
def get_data():
    return jsonify(latest_data)


@app.route('/analyze', methods=['POST'])
def analyze():
    global latest_data

    # Guard: API key not set
    if not STEPFUN_API_KEY:
        msg = ("⚠️ STEPFUN_API_KEY is not configured. "
               "Go to Render → Environment Variables, add STEPFUN_API_KEY, then redeploy.")
        latest_data["ai_analysis"] = msg
        return jsonify({"ai_analysis": msg})

    # Guard: ESP32 has not sent data yet
    if latest_data.get("mq135") is None:
        msg = "⚠️ No sensor data received yet. Make sure the ESP32 is powered and connected to WiFi."
        latest_data["ai_analysis"] = msg
        return jsonify({"ai_analysis": msg})

    system_prompt = (
        "You are an expert AI Food Safety Analyst. "
        "Analyze the provided sensor data: "
        "MQ135 (CO₂ / Ammonia level), MQ4 (Methane level), "
        "Temperature (°C), Humidity (%), and RGB colour values from a colour sensor. "
        "Give a concise 2-sentence verdict: is the food likely FRESH or SPOILING? "
        "Mention the most significant indicator."
    )
    user_prompt = f"Sensor Readings: {latest_data}"

    try:
        response = client.chat.completions.create(
            model="step-3-5-flash",   # StepFun Step 3.5 Flash (free tier)
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user",   "content": user_prompt}
            ],
            max_tokens=150
        )
        ai_result = response.choices[0].message.content
        latest_data["ai_analysis"] = ai_result
    except Exception as e:
        latest_data["ai_analysis"] = f"AI Error: {str(e)}"

    return jsonify({"ai_analysis": latest_data["ai_analysis"]})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)