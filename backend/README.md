# Backend (FastAPI)

Prediction service of the Cross-Country Ski Race Time Predictor (contract: report Chapter 4, Table 4.6).

## Setup (from the project root, virtual environment active)

```bash
pip install -r requirements.txt
python -m experiments.train_final        # trains the ensemble on all 369 skiers -> backend/models/
python -m pytest backend/tests -q        # 10 API tests
uvicorn backend.app.main:app --port 8000 # interactive docs: http://localhost:8000/docs
```

`train_final` needs `data/raw/` (supervisor's data) and `results/baselines_v2_predictions.csv`
(nested out-of-fold predictions, used to calibrate the 90 % intervals).

## Model
- Ensemble: mean of Gradient Boosting, MLP and SVR (Section 3.5.3), one model per scenario:
  `model_A.joblib` (starting wave known), `model_B.joblib` (unknown).
- Interval: conformal, 90 %. Scenario A: one width per wave. Scenario B: one width per tertile of the predicted time.
- Explanation: SHAP (permutation explainer); contributions add up to prediction − baseline.

The `.joblib` files contain training data and are git-ignored. Share them inside the team privately.

## Frontend
Set `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:8000`. CORS allows `http://localhost:5173`
(change with the `CORS_ORIGINS` environment variable).
