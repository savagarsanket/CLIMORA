
from flask import Flask, render_template, jsonify, request
import requests
import csv
import os

# ==========================================
# CLIMORA - FLASK APPLICATION
# ==========================================

app = Flask(__name__)

# Open-Meteo API endpoints
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
WEATHER_URL = "https://api.open-meteo.com/v1/forecast"

# Project directories
MODEL_DIR = os.path.join(app.root_path, "models")
DATA_DIR = os.path.join(app.root_path, "data")


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def home():
    return render_template("index.html")


# ==========================================
# CITY SEARCH API
# ==========================================

@app.route("/api/search")
def search_city():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city name"}), 400

    try:
        response = requests.get(
            GEOCODING_URL,
            params={
                "name": city,
                "count": 1,
                "language": "en",
                "format": "json"
            },
            timeout=10
        )

        response.raise_for_status()

        results = response.json().get("results", [])

        if not results:
            return jsonify({"error": "City not found"}), 404

        place = results[0]

        return jsonify({
            "name": place["name"],
            "country": place.get("country", ""),
            "latitude": place["latitude"],
            "longitude": place["longitude"]
        })

    except requests.RequestException:
        return jsonify({
            "error": "Unable to connect to weather service"
        }), 502


# ==========================================
# LIVE WEATHER API
# ==========================================

@app.route("/api/weather")
def get_weather():

    try:
        latitude = float(request.args.get("latitude"))
        longitude = float(request.args.get("longitude"))

        response = requests.get(
            WEATHER_URL,
            params={
                "latitude": latitude,
                "longitude": longitude,

                "current": [
                    "temperature_2m",
                    "relative_humidity_2m",
                    "apparent_temperature",
                    "is_day",
                    "precipitation",
                    "weather_code",
                    "wind_speed_10m",
                    "surface_pressure"
                ],

                "hourly": [
                    "temperature_2m",
                    "precipitation_probability"
                ],

                "daily": [
                    "weather_code",
                    "temperature_2m_max",
                    "temperature_2m_min",
                    "precipitation_probability_max"
                ],

                "timezone": "auto",
                "forecast_days": 7
            },
            timeout=15
        )

        response.raise_for_status()

        return jsonify(response.json())

    except (ValueError, TypeError):
        return jsonify({
            "error": "Invalid location coordinates"
        }), 400

    except requests.RequestException:
        return jsonify({
            "error": "Unable to fetch weather data"
        }), 502


# ==========================================
# COMMON CSV READER FOR ML FILES
# ==========================================

def read_model_csv(filename):

    file_path = os.path.join(MODEL_DIR, filename)

    if not os.path.exists(file_path):
        raise FileNotFoundError(file_path)

    with open(
        file_path,
        "r",
        newline="",
        encoding="utf-8-sig"
    ) as file:

        return list(csv.DictReader(file))


# ==========================================
# ML API 1 - MODEL METRICS
# ==========================================

@app.route("/api/ml/metrics")
def ml_metrics():

    try:
        rows = read_model_csv("metrics.csv")

        metrics = {
            row["metric"]: float(row["value"])
            for row in rows
        }

        return jsonify(metrics)

    except (FileNotFoundError, KeyError, ValueError):
        app.logger.exception("ML metrics error")

        return jsonify({
            "error": "Model metrics are unavailable"
        }), 500


# ==========================================
# ML API 2 - FEATURE IMPORTANCE
# ==========================================

@app.route("/api/ml/importance")
def ml_importance():

    try:
        rows = read_model_csv("feature_importance.csv")

        importance = [
            {
                "feature": row["feature"],
                "importance": float(row["%IncMSE"])
            }
            for row in rows
        ]

        importance.sort(
            key=lambda item: item["importance"],
            reverse=True
        )

        return jsonify(importance)

    except (FileNotFoundError, KeyError, ValueError):
        app.logger.exception("Feature importance error")

        return jsonify({
            "error": "Feature importance is unavailable"
        }), 500


# ==========================================
# ML API 3 - ACTUAL VS ESTIMATED TEMPERATURE
# ==========================================

@app.route("/api/ml/predictions")
def ml_predictions():

    try:
        rows = read_model_csv("predictions.csv")

        # Limit response size for dashboard performance
        sample_size = 100

        step = max(1, len(rows) // sample_size)

        sampled_rows = rows[::step][:sample_size]

        predictions = [
            {
                "actual": float(row["actual_temperature"]),
                "predicted": float(row["predicted_temperature"])
            }
            for row in sampled_rows
        ]

        return jsonify(predictions)

    except (FileNotFoundError, KeyError, ValueError):
        app.logger.exception("Prediction data error")

        return jsonify({
            "error": "Prediction results are unavailable"
        }), 500


# ==========================================
# HISTORICAL WEATHER ANALYTICS
# ==========================================

@app.route("/api/analytics/temperature")
def historical_temperature():

    try:
        dataset_path = os.path.join(
            DATA_DIR,
            "weather.csv"
        )

        if not os.path.exists(dataset_path):
            raise FileNotFoundError(dataset_path)

        monthly_data = {}

        with open(
            dataset_path,
            "r",
            encoding="utf-8-sig",
            newline=""
        ) as file:

            # Skip the two metadata rows.
            next(file)  # Skip metadata heading
            next(file)  # Skip metadata values
            next(file)  # Skip blank line
            reader = csv.DictReader(file)  # Read actual CSV headings

            if not reader.fieldnames:
                raise ValueError("CSV header is missing")

            # Find the temperature column.
            temperature_column = next(
                (
                    column
                    for column in reader.fieldnames
                    if column.startswith("temperature_2m")
                ),
                None
            )

            if temperature_column is None:
                raise ValueError("Temperature column not found")

            # Read hourly records and group them by month.
            for row in reader:

                try:
                    date = row["time"][:7]

                    temperature = float(
                        row[temperature_column]
                    )

                    monthly_data.setdefault(
                        date, []
                    ).append(temperature)

                except (ValueError, TypeError, KeyError):
                    continue

        # Calculate monthly average temperatures.
        result = []

        for month in sorted(monthly_data):

            values = monthly_data[month]

            if not values:
                continue

            average_temperature = sum(values) / len(values)

            result.append({
                "month": month,
                "temperature": round(average_temperature, 2)
            })

        if not result:
            raise ValueError("No valid temperature records found")

        return jsonify(result)

    except Exception:
        app.logger.exception(
            "Historical temperature analytics failed"
        )

        return jsonify({
            "error": "Unable to load historical data"
        }), 500


# ==========================================
# RUN FLASK APPLICATION
# ==========================================

if __name__ == "__main__":
    app.run(debug=True)
