# SKYCAST AI — Python FastAPI & ML Backend

Standalone Python backend providing REST weather endpoints, SQLite/PostgreSQL persistence, and Scikit-learn / XGBoost historical weather modeling.

## Quick Start (SQLite development)

```bash
cd python_backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Set your environment variables:

```bash
export GEMINI_API_KEY="your-gemini-api-key"
# Optional: switch from default SQLite to PostgreSQL in production:
# export DATABASE_URL="postgresql://user:password@localhost:5432/skycast"
```

Run the FastAPI server:

```bash
uvicorn main:app --reload --port 8000
```

Interactive OpenAPI docs will be available at `http://localhost:8000/docs`.

## Train & Evaluate ML Weather Models

```bash
python ml_engine.py
```

Diagnostic plots are written to `python_backend/artifacts/`.

### Scientific Disclaimer
The ML baselines in `ml_engine.py` are educational models trained on historical ERA5 reanalysis data from Open-Meteo. Simple tabular ML models **cannot** accurately predict tropical cyclones, tornadoes, or extreme flash floods without validated specialist Numerical Weather Prediction (NWP) ensembles and radar/satellite assimilation. Always consult official national meteorological agencies (IMD, NWS, JMA, Met Office).
