"""
SKYCAST AI — FastAPI REST Backend (Standalone Python Deployment).
Integrates Open-Meteo live forecasts, geocoding, ML evaluation, and SQLite/PostgreSQL storage.
"""
import os
from datetime import datetime, timezone
from typing import Optional

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import ChatLog, ModelRun, SavedCity, get_db, init_db
from ml_engine import train_and_evaluate

load_dotenv()
init_db()

app = FastAPI(
    title="SKYCAST AI Weather Intelligence API",
    version="1.0.0",
    description="Live Open-Meteo forecasting, ML weather baselines, and conversational AI proxy.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class CityCreate(BaseModel):
    name: str
    country: str
    latitude: float
    longitude: float
    timezone: str = "auto"


class ChatRequest(BaseModel):
    message: str
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    language: str = "en"


@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


@app.get("/api/geocode")
async def geocode(q: str = Query(..., min_length=1)):
    async with httpx.AsyncClient(timeout=10.0) as client:
        r = await client.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": q, "count": 8, "language": "en", "format": "json"},
        )
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail="Geocoding service error")
        return r.json()


@app.get("/api/weather")
async def get_weather(lat: float, lon: float, timezone_name: str = "auto"):
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": (
            "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
            "precipitation,rain,weather_code,cloud_cover,pressure_msl,"
            "wind_speed_10m,wind_direction_10m,wind_gusts_10m"
        ),
        "hourly": (
            "temperature_2m,relative_humidity_2m,precipitation_probability,"
            "precipitation,wind_speed_10m,wind_direction_10m,uv_index,visibility,weather_code"
        ),
        "daily": (
            "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,"
            "uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max"
        ),
        "past_days": 1,
        "forecast_days": 14,
        "timezone": timezone_name,
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        r = await client.get("https://api.open-meteo.com/v1/forecast", params=params)
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail="Open-Meteo forecast error")
        payload = r.json()
        payload["fetched_at"] = datetime.now(timezone.utc).isoformat()
        return payload


@app.get("/api/ml/evaluate")
def run_ml_evaluation(
    lat: float,
    lon: float,
    label: str = "Location",
    days: int = Query(365, ge=60, le=1825),
    db: Session = Depends(get_db),
):
    try:
        result = train_and_evaluate(lat=lat, lon=lon, label=label, days=days)
        record = ModelRun(
            location_name=label,
            latitude=lat,
            longitude=lon,
            temp_mae=result["temperature_forecast"]["mae"],
            temp_rmse=result["temperature_forecast"]["rmse"],
            temp_r2=result["temperature_forecast"]["r2"],
            rain_accuracy=result["rainfall_prediction"]["accuracy"],
        )
        db.add(record)
        db.commit()
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/cities")
def list_cities(db: Session = Depends(get_db)):
    return db.query(SavedCity).order_by(SavedCity.created_at.desc()).all()


@app.post("/api/cities")
def add_city(city: CityCreate, db: Session = Depends(get_db)):
    row = SavedCity(**city.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@app.delete("/api/cities/{city_id}")
def delete_city(city_id: int, db: Session = Depends(get_db)):
    row = db.query(SavedCity).filter(SavedCity.id == city_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="City not found")
    db.delete(row)
    db.commit()
    return {"deleted": city_id}


@app.post("/api/chat")
async def chat_with_weather_ai(req: ChatRequest, db: Session = Depends(get_db)):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY not configured")

    weather_context = ""
    if req.latitude is not None and req.longitude is not None:
        w = await get_weather(req.latitude, req.longitude)
        weather_context = f"\nLive Open-Meteo current snapshot: {w.get('current')}"

    from google import genai
    client = genai.Client(api_key=api_key)
    lang = "Tamil" if req.language == "ta" else "English"
    prompt = (
        f"You are SKYCAST AI, a meteorological assistant. Answer in {lang}. "
        f"Never fabricate weather numbers or claim simple ML predicts cyclones."
        f"{weather_context}\n\nUser question: {req.message}"
    )
    response = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
    reply_text = response.text or "No response generated."

    db.add(ChatLog(role="user", message=req.message, location_name=req.location_name, language=req.language))
    db.add(ChatLog(role="assistant", message=reply_text, location_name=req.location_name, language=req.language))
    db.commit()
    return {"reply": reply_text, "fetched_at": datetime.now(timezone.utc).isoformat()}
