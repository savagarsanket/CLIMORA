# CLIMORA — Weather Intelligence Platform

CLIMORA is a weather intelligence web application that combines live weather information, weather forecasting, historical weather analytics, and experimental machine learning-based temperature estimation.

## Features

- Live weather information for searched cities.
- Seven-day weather forecast.
- Historical weather analytics and visualizations.
- Random Forest Regression-based temperature estimation.
- Model performance evaluation.
- Feature importance visualization.
- Actual vs Estimated temperature comparison.
- Invalid city search handling.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, Flask |
| Weather Data | Open-Meteo API |
| Machine Learning | R, Random Forest Regression |
| Data Processing | CSV |
| Visualization | Chart.js |

## Machine Learning

CLIMORA uses a Random Forest Regression model for experimental historical temperature estimation.

The model uses observed weather variables from the same hour to estimate that hour's temperature.

### Model Performance

| Metric | Result |
|---|---:|
| Mean Absolute Error (MAE) | 0.5741 °C |
| Root Mean Squared Error (RMSE) | 0.7867 °C |
| R-squared (R²) | 0.9810 |

**Important:** This model performs historical temperature estimation. It is not a future weather forecasting model.

## Project Structure

```text
CLIMORA/
├── R/
│   ├── train_model.R
│   ├── evaluate.R
│   └── predict.R
├── data/
│   └── weather.csv
├── models/
│   ├── climora_model.rds
│   ├── feature_importance.csv
│   ├── metrics.csv
│   └── predictions.csv
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
├── templates/
│   └── index.html
├── app.py
├── requirements.txt
└── README.md
```

## Installation and Execution

### 1. Clone the repository

```bash
git clone https://github.com/savagarsanket/CLIMORA.git
cd CLIMORA
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

### 3. Activate the environment

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Run the application

```bash
python app.py
```

Open the local Flask address displayed in the terminal.

## Limitations

- Machine learning results depend on the available historical dataset.
- The experimental ML model estimates historical temperatures rather than future temperatures.
- Live weather information depends on external API availability.

## Data Source

Weather information is obtained using the Open-Meteo API.

## License

This project is developed for academic purposes.
