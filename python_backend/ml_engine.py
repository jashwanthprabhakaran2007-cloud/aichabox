"""
SKYCAST AI — Machine Learning Weather Prediction Engine.
Fetches real historical ERA5 weather data from Open-Meteo Archive,
performs preprocessing & cyclical/lag feature engineering, trains and evaluates:
  1. Temperature forecasting (Ridge & optional XGBoost Regressor)
  2. Rainfall occurrence prediction (RandomForest / XGBoost Classifier)
  3. Humidity forecasting (Ridge Regressor)
  4. Weather condition classification (Clear / Cloudy / Rainy / Severe)
Generates diagnostic Matplotlib visualizations saved to ./artifacts/.

NOTE: Simple statistical/ML models trained on station history CANNOT reliably
predict tropical cyclones or extreme convective storms. Always rely on
validated NWP centers and official meteorological warnings for severe weather.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, Any, Tuple

import httpx
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    r2_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

try:
    from xgboost import XGBClassifier, XGBRegressor
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
ARTIFACTS_DIR.mkdir(exist_ok=True)


def fetch_historical_dataframe(lat: float, lon: float, days: int = 365) -> pd.DataFrame:
    """Download historical daily weather records from Open-Meteo Archive API."""
    end_date = (datetime.now(timezone.utc) - timedelta(days=5)).date()
    start_date = end_date - timedelta(days=max(60, min(days, 1825)))

    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "daily": ",".join([
            "weather_code",
            "temperature_2m_max",
            "temperature_2m_min",
            "temperature_2m_mean",
            "relative_humidity_2m_mean",
            "precipitation_sum",
            "wind_speed_10m_max",
            "pressure_msl_mean",
        ]),
        "timezone": "auto",
    }

    with httpx.Client(timeout=20.0) as client:
        response = client.get("https://archive-api.open-meteo.com/v1/archive", params=params)
        response.raise_for_status()
        data = response.json()

    daily = data.get("daily", {})
    df = pd.DataFrame({
        "date": pd.to_datetime(daily["time"]),
        "temp_max": daily["temperature_2m_max"],
        "temp_min": daily["temperature_2m_min"],
        "temp_mean": daily["temperature_2m_mean"],
        "humidity_mean": daily["relative_humidity_2m_mean"],
        "precipitation": daily["precipitation_sum"],
        "wind_max": daily["wind_speed_10m_max"],
        "pressure_mean": daily["pressure_msl_mean"],
        "weather_code": daily["weather_code"],
    })
    return df.dropna().reset_index(drop=True)


def map_weather_class(code: int, precip: float) -> str:
    """Group WMO weather codes into 4 broad classes."""
    if code in (95, 96, 99) or precip >= 25:
        return "Storm/Heavy"
    if precip >= 1.0 or code in range(51, 87):
        return "Rain/Wet"
    if code in (2, 3, 45, 48):
        return "Cloudy/Fog"
    return "Clear/Fair"


def engineer_features(df: pd.DataFrame) -> Tuple[pd.DataFrame, list]:
    """Create lagged meteorological predictors and cyclical day-of-year encodings."""
    work = df.sort_values("date").copy()
    doy = work["date"].dt.dayofyear
    work["season_sin"] = np.sin(2 * np.pi * doy / 365.25)
    work["season_cos"] = np.cos(2 * np.pi * doy / 365.25)

    for col in ("temp_mean", "humidity_mean", "precipitation", "wind_max", "pressure_mean"):
        work[f"{col}_lag1"] = work[col].shift(1)
        work[f"{col}_lag2"] = work[col].shift(2)

    work["temp_roll3"] = work["temp_mean"].shift(1).rolling(3).mean()
    work["precip_roll3"] = work["precipitation"].shift(1).rolling(3).sum()
    work["rain_target"] = (work["precipitation"] >= 1.0).astype(int)
    work["weather_class"] = [
        map_weather_class(int(c), float(p))
        for c, p in zip(work["weather_code"], work["precipitation"])
    ]

    work = work.dropna().reset_index(drop=True)
    features = [
        "season_sin", "season_cos",
        "temp_mean_lag1", "temp_mean_lag2", "temp_roll3",
        "humidity_mean_lag1", "humidity_mean_lag2",
        "precipitation_lag1", "precipitation_lag2", "precip_roll3",
        "wind_max_lag1", "pressure_mean_lag1",
    ]
    return work, features


def train_and_evaluate(lat: float, lon: float, label: str = "location", days: int = 365) -> Dict[str, Any]:
    """Train all weather models chronologically and save diagnostic plots."""
    raw_df = fetch_historical_dataframe(lat, lon, days=days)
    df, features = engineer_features(raw_df)

    split = int(len(df) * 0.8)
    train_df, test_df = df.iloc[:split], df.iloc[split:]
    X_train, X_test = train_df[features], test_df[features]

    # 1. Temperature Forecasting
    temp_model = (
        XGBRegressor(n_estimators=180, max_depth=4, learning_rate=0.05, random_state=42)
        if HAS_XGBOOST
        else Pipeline([("scaler", StandardScaler()), ("reg", Ridge(alpha=2.0))])
    )
    temp_model.fit(X_train, train_df["temp_mean"])
    temp_pred = temp_model.predict(X_test)
    temp_metrics = {
        "model": "XGBRegressor" if HAS_XGBOOST else "Ridge (Standardized)",
        "mae": round(float(mean_absolute_error(test_df["temp_mean"], temp_pred)), 3),
        "rmse": round(float(np.sqrt(mean_squared_error(test_df["temp_mean"], temp_pred))), 3),
        "r2": round(float(r2_score(test_df["temp_mean"], temp_pred)), 3),
    }

    # 2. Humidity Forecasting
    hum_model = Pipeline([("scaler", StandardScaler()), ("reg", Ridge(alpha=3.0))])
    hum_model.fit(X_train, train_df["humidity_mean"])
    hum_pred = np.clip(hum_model.predict(X_test), 0, 100)
    hum_metrics = {
        "model": "Ridge (Standardized)",
        "mae": round(float(mean_absolute_error(test_df["humidity_mean"], hum_pred)), 2),
        "rmse": round(float(np.sqrt(mean_squared_error(test_df["humidity_mean"], hum_pred))), 2),
        "r2": round(float(r2_score(test_df["humidity_mean"], hum_pred)), 3),
    }

    # 3. Rainfall Prediction (Binary: >= 1 mm/day)
    rain_model = (
        XGBClassifier(n_estimators=150, max_depth=3, learning_rate=0.05, eval_metric="logloss", random_state=42)
        if HAS_XGBOOST
        else RandomForestClassifier(n_estimators=200, max_depth=6, random_state=42)
    )
    rain_model.fit(X_train, train_df["rain_target"])
    rain_pred = rain_model.predict(X_test)
    rain_metrics = {
        "model": "XGBClassifier" if HAS_XGBOOST else "RandomForestClassifier",
        "accuracy": round(float(accuracy_score(test_df["rain_target"], rain_pred)), 3),
        "f1": round(float(f1_score(test_df["rain_target"], rain_pred, zero_division=0)), 3),
    }

    # 4. Weather Condition Classification
    cls_model = RandomForestClassifier(n_estimators=200, max_depth=6, random_state=42)
    cls_model.fit(X_train, train_df["weather_class"])
    cls_pred = cls_model.predict(X_test)
    cls_metrics = {
        "model": "RandomForestClassifier",
        "accuracy": round(float(accuracy_score(test_df["weather_class"], cls_pred)), 3),
        "report": classification_report(test_df["weather_class"], cls_pred, output_dict=True, zero_division=0),
    }

    # Save Matplotlib Diagnostic Plots
    safe_label = "".join(ch for ch in label.lower() if ch.isalnum() or ch == "_")[:30] or "site"
    plot_path = ARTIFACTS_DIR / f"{safe_label}_forecast_eval.png"

    fig, axes = plt.subplots(2, 1, figsize=(10, 7), dpi=130)
    fig.patch.set_facecolor("#0A1120")
    for ax in axes:
        ax.set_facecolor("#0F172A")
        ax.tick_params(colors="#CBD5E1")
        ax.spines["top"].set_color("#1E293B")
        ax.spines["right"].set_color("#1E293B")
        ax.spines["bottom"].set_color("#334155")
        ax.spines["left"].set_color("#334155")

    axes[0].plot(test_df["date"], test_df["temp_mean"], label="Actual Temp (°C)", color="#38BDF8", linewidth=1.8)
    axes[0].plot(test_df["date"], temp_pred, label="Predicted Temp (°C)", color="#F59E0B", linestyle="--", linewidth=1.6)
    axes[0].set_title(f"{label} — Temperature Test Evaluation (MAE {temp_metrics['mae']}°C)", color="#F8FAFC")
    axes[0].legend(facecolor="#0F172A", edgecolor="#334155", labelcolor="#E2E8F0")

    axes[1].plot(test_df["date"], test_df["humidity_mean"], label="Actual Humidity (%)", color="#34D399", linewidth=1.6)
    axes[1].plot(test_df["date"], hum_pred, label="Predicted Humidity (%)", color="#A78BFA", linestyle="--", linewidth=1.5)
    axes[1].set_title(f"{label} — Humidity Test Evaluation (MAE {hum_metrics['mae']}%)", color="#F8FAFC")
    axes[1].legend(facecolor="#0F172A", edgecolor="#334155", labelcolor="#E2E8F0")

    plt.tight_layout()
    plt.savefig(plot_path, facecolor=fig.get_facecolor())
    plt.close(fig)

    latest_X = df.iloc[[-1]][features]
    next_temp = round(float(temp_model.predict(latest_X)[0]), 1)
    next_hum = round(float(np.clip(hum_model.predict(latest_X)[0], 0, 100)), 1)
    next_rain_prob = round(float(rain_model.predict_proba(latest_X)[0][1]) * 100, 1) if hasattr(rain_model, "predict_proba") else 0.0
    next_class = str(cls_model.predict(latest_X)[0])

    return {
        "location": label,
        "samples": {"total": len(df), "train": len(train_df), "test": len(test_df)},
        "xgboost_available": HAS_XGBOOST,
        "temperature_forecast": temp_metrics,
        "humidity_forecast": hum_metrics,
        "rainfall_prediction": rain_metrics,
        "weather_classification": cls_metrics,
        "next_day_baseline": {
            "temp_mean_c": next_temp,
            "humidity_pct": next_hum,
            "rain_probability_pct": next_rain_prob,
            "predicted_class": next_class,
        },
        "plot_artifact": str(plot_path),
        "disclaimer": (
            "Educational historical ML baseline only. Do not use simple ML models "
            "to predict cyclones or severe weather warnings; always rely on official "
            "meteorological agencies (IMD, NWS, JMA, Met Office)."
        ),
    }


if __name__ == "__main__":
    import json
    result = train_and_evaluate(13.0827, 80.2707, label="Chennai", days=365)
    print(json.dumps(result, indent=2))
