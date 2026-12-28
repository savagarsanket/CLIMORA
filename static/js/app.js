
// ==========================================
// CLIMORA - FRONTEND APPLICATION
// Live Weather + Historical ML Intelligence
// ==========================================

const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");

let currentLocation = {
    name: "Vadodara",
    country: "India",
    latitude: 22.2994,
    longitude: 73.2081
};

// Store chart instances to prevent duplicate charts.
let importanceChart = null;
let predictionChart = null;


// ==========================================
// WEATHER DESCRIPTION
// ==========================================

function weatherDescription(code) {
    if (code === 0) return "Clear sky";
    if ([1, 2, 3].includes(code)) return "Partly cloudy";
    if ([45, 48].includes(code)) return "Foggy";
    if ([51, 53, 55, 61, 63, 65].includes(code)) return "Rainy";
    if ([71, 73, 75].includes(code)) return "Snowfall";
    if ([80, 81, 82].includes(code)) return "Rain showers";
    if ([95, 96, 99].includes(code)) return "Thunderstorm";
    return "Weather conditions available";
}


// ==========================================
// LIVE WEATHER
// ==========================================

async function loadWeather(latitude, longitude) {
    try {
        const response = await fetch(
            `/api/weather?latitude=${latitude}&longitude=${longitude}`
        );

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        const current = data.current;
        const daily = data.daily;

        document.getElementById("temperature").textContent =
            `${Math.round(current.temperature_2m)}°`;

        document.getElementById("feelsLike").textContent =
            `${current.apparent_temperature}°C`;

        document.getElementById("humidity").textContent =
            `${current.relative_humidity_2m}%`;

        document.getElementById("wind").textContent =
            `${current.wind_speed_10m} km/h`;

        document.getElementById("pressure").textContent =
            `${current.surface_pressure} hPa`;

        document.getElementById("weatherDescription").textContent =
            weatherDescription(current.weather_code);

        document.getElementById("forecastGrid").innerHTML =
            daily.time.map((date, index) => {
                const day = new Date(`${date}T00:00:00`)
                    .toLocaleDateString("en", { weekday: "short" });

                return `
                    <div class="forecast-day">
                        <p>${day}</p>
                        <strong>${Math.round(daily.temperature_2m_max[index])}°</strong>
                        <p>${Math.round(daily.temperature_2m_min[index])}° min</p>
                    </div>
                `;
            }).join("");

    } catch (error) {
        console.error("Weather error:", error);
        document.getElementById("weatherDescription").textContent =
            "Unable to load weather data.";
    }
}


// ==========================================
// CITY SEARCH
// ==========================================

async function searchCity() {
    const city = cityInput.value.trim();

    if (!city) return;

    try {
        searchBtn.disabled = true;
        searchBtn.textContent = "Searching...";

        const response = await fetch(
            `/api/search?city=${encodeURIComponent(city)}`
        );

        const place = await response.json();

        if (!response.ok) throw new Error(place.error);

        currentLocation = place;

        document.getElementById("locationName").textContent =
            `${place.name}, ${place.country}`;

        await loadWeather(place.latitude, place.longitude);

    } catch (error) {
        alert(error.message || "City search failed.");
    } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = "Search";
    }
}

searchBtn.addEventListener("click", searchCity);

cityInput.addEventListener("keydown", event => {
    if (event.key === "Enter") searchCity();
});


// ==========================================
// ML MODEL PERFORMANCE
// ==========================================

async function loadMLMetrics() {
    try {
        const response = await fetch("/api/ml/metrics");
        const metrics = await response.json();

        if (!response.ok) throw new Error(metrics.error);

        document.getElementById("maeValue").textContent =
            Number(metrics.MAE).toFixed(3);

        document.getElementById("rmseValue").textContent =
            Number(metrics.RMSE).toFixed(3);

        document.getElementById("r2Value").textContent =
            Number(metrics.R_squared).toFixed(3);

    } catch (error) {
        console.error("ML metrics error:", error);
    }
}


// ==========================================
// FEATURE IMPORTANCE CHART
// ==========================================

async function loadFeatureImportance() {
    try {
        const response = await fetch("/api/ml/importance");
        const features = await response.json();

        if (!response.ok) throw new Error(features.error);

        const labels = features.map(item => item.feature);
        const values = features.map(item => item.importance);

        const ctx = document.getElementById("importanceChart");

        importanceChart = new Chart(ctx, {
            type: "bar",
            data: {
                labels: labels,
                datasets: [{
                    label: "Feature Importance (%IncMSE)",
                    data: values,
                    borderWidth: 1,
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: "#ffffff" }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: "#b8c2d1" },
                        grid: { color: "rgba(255,255,255,0.08)" }
                    },
                    y: {
                        ticks: { color: "#b8c2d1" },
                        grid: { display: false }
                    }
                }
            }
        });

    } catch (error) {
        console.error("Feature importance error:", error);
    }
}


// ==========================================
// ACTUAL VS ESTIMATED CHART
// ==========================================

async function loadPredictions() {
    try {
        const response = await fetch("/api/ml/predictions");
        const predictions = await response.json();

        if (!response.ok) throw new Error(predictions.error);

        const labels = predictions.map((item, index) => index + 1);
        const actual = predictions.map(item => item.actual);
        const predicted = predictions.map(item => item.predicted);

        const ctx = document.getElementById("predictionChart");

        predictionChart = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: "Actual Temperature",
                        data: actual,
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.25
                    },
                    {
                        label: "Estimated Temperature",
                        data: predicted,
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.25
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: "#ffffff" }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: "Sampled historical records",
                            color: "#b8c2d1"
                        },
                        ticks: { color: "#b8c2d1" },
                        grid: { color: "rgba(255,255,255,0.08)" }
                    },
                    y: {
                        title: {
                            display: true,
                            text: "Temperature (°C)",
                            color: "#b8c2d1"
                        },
                        ticks: { color: "#b8c2d1" },
                        grid: { color: "rgba(255,255,255,0.08)" }
                    }
                }
            }
        });

    } catch (error) {
        console.error("Prediction chart error:", error);
    }
}


// ==========================================
// INITIALIZE DASHBOARD
// ==========================================

// Load live Vadodara weather.
loadWeather(currentLocation.latitude, currentLocation.longitude);

// Load all historical ML information.
loadMLMetrics();
loadFeatureImportance();
loadPredictions();


// ==========================================
// HISTORICAL TEMPERATURE ANALYTICS
// ==========================================

let historicalTemperatureChart = null;

async function loadTemperatureAnalytics() {
    try {
        const response = await fetch("/api/analytics/temperature");

        if (!response.ok) {
            throw new Error("Unable to load historical temperatures");
        }

        const data = await response.json();

        const canvas = document.getElementById("temperatureChart");

        if (!canvas) {
            throw new Error("Temperature chart canvas not found");
        }

        // Convert YYYY-MM into readable month labels.
        const labels = data.map(item => {
            const [year, month] = item.month.split("-");
            return new Date(Number(year), Number(month) - 1)
                .toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric"
                });
        });

        const temperatures = data.map(item => item.temperature);

        // Remove an earlier chart instance before creating a new one.
        if (historicalTemperatureChart) {
            historicalTemperatureChart.destroy();
        }

        historicalTemperatureChart = new Chart(canvas, {
            type: "line",

            data: {
                labels: labels,
                datasets: [{
                    label: "Average Temperature (°C)",
                    data: temperatures,
                    borderColor: "#19d9f5",
                    backgroundColor: "rgba(25, 217, 245, 0.12)",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.35,
                    pointRadius: 2,
                    pointHoverRadius: 5
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        labels: {
                            color: "#ffffff"
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#b8cce5",
                            maxTicksLimit: 12
                        },
                        grid: {
                            color: "rgba(255,255,255,0.07)"
                        }
                    },

                    y: {
                        title: {
                            display: true,
                            text: "Temperature (°C)",
                            color: "#ffffff"
                        },
                        ticks: {
                            color: "#b8cce5"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.07)"
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error("Historical temperature chart error:", error);
    }
}

// Load historical analytics.
loadTemperatureAnalytics();
