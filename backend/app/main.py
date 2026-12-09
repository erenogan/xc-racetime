"""Prediction service for the Cross-Country Ski Race Time Predictor.

Run from the project root:
    uvicorn backend.app.main:app --reload --port 8000
Endpoints (contract in Chapter 4, Table 4.6):
    GET  /api/health   service status and model version
    GET  /api/meta     labels, units and valid ranges of the inputs
    POST /api/predict  race time, 90 % interval and input contributions
"""
import json
import os
import sys
from pathlib import Path
from typing import List, Literal, Optional

import joblib
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationInfo, create_model, field_validator

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))  # the saved models reference classes in src/

MODELS = ROOT / "backend" / "models"
META = json.loads((MODELS / "meta.json").read_text())
R = META["ranges"]
MODEL = {"A_with_wave": joblib.load(MODELS / "model_A.joblib"),
         "B_without_wave": joblib.load(MODELS / "model_B.joblib")}
VERSION = META["version"]

# API field -> (data column, label, unit, type, step)
FIELDS = [
    ("age", "Age", "Age", "years", "int", None),
    ("height_m", "SRBH", "Height", "m", "float", 0.01),
    ("weight_kg", "SRBM", "Weight", "kg", "float", 0.1),
    ("gender", "Gender1", "Gender", None, "enum", None),
    ("bmt_races_5y", "BMT5", "BMT races completed in the last 5 years", None, "int", None),
    ("bmt_races_10y", "BMT10", "BMT races completed in the last 10 years", None, "int", None),
    ("racing_years_10y", "YRS10", "Ski-racing seasons in the last 11 seasons (including this one)", None, "int", None),
    ("racing_years_total", "YRSALL", "Total years of ski racing", "years", "int", None),
    ("weekly_hours_xc", "HrsXC", "Weekly cross-country ski training (last 6 weeks)", "h/week", "float", 0.5),
    ("weekly_hours_strength", "HrsSP", "Weekly strength & power training", "h/week", "float", 0.5),
    ("weekly_hours_other", "HrsOther", "Weekly other training", "h/week", "float", 0.5),
    ("training_level", "HrsTot", "Overall training level", None, "int", None),
    ("races_completed_season", "RaceComp", "Races completed this season", None, "int", None),
    ("races_planned_season", "RacePlnd", "Races planned this season", None, "int", None),
    ("wave", "Wave", "Starting wave (if known)", None, "int", None),
]
COL = {f[0]: f[1] for f in FIELDS}
LABEL = {f[1]: f[2] for f in FIELDS}
LABEL["BMI"] = "BMI (from height and weight)"
API_NAME = {f[1]: f[0] for f in FIELDS}
API_NAME["BMI"] = "bmi"
TRAINING_LEVELS = ["1 – Very low (about 6 h/week)", "2 – Low (about 9 h/week)",
                   "3 – Moderate (about 11 h/week)", "4 – High (about 13 h/week)",
                   "5 – Very high (about 19 h/week)"]


def _rng(col, kind):
    lo, hi = R[col]
    return (int(np.floor(lo)), int(np.ceil(hi))) if kind == "int" else (round(lo, 2), round(hi, 2))


def _meta_fields():
    out = []
    for name, col, label, unit, kind, step in FIELDS:
        f = {"name": name, "label": label, "type": kind, "required": name != "wave"}
        if unit:
            f["unit"] = unit
        if kind == "enum":
            f["options"] = ["female", "male"]
        else:
            f["min"], f["max"] = _rng(col, kind)
            if step:
                f["step"] = step
        if name == "training_level":
            f["options"] = TRAINING_LEVELS
        out.append(f)
    return out


META_FIELDS = _meta_fields()


def _field(name, col, kind):
    if kind == "enum":
        return (Literal["female", "male"], ...)
    lo, hi = _rng(col, kind)
    typ = int if kind == "int" else float
    if name == "wave":
        return (Optional[typ], Field(None, ge=lo, le=hi))
    return (typ, Field(..., ge=lo, le=hi))


_Base = create_model("PredictBase", **{n: _field(n, c, k) for n, c, _, _, k, _ in FIELDS})


class PredictRequest(_Base):
    @field_validator("bmt_races_10y")
    @classmethod
    def bmt_consistency(cls, v, info: ValidationInfo):  # FR-5; error is reported on bmt_races_10y
        five = info.data.get("bmt_races_5y")
        if five is not None and five > v:
            raise ValueError("must be at least the number of BMT races in the last 5 years")
        return v


class Contribution(BaseModel):
    feature: str
    label: str
    value: object
    contribution_min: float


class Interval(BaseModel):
    lower: float
    upper: float
    coverage: float


class PredictResponse(BaseModel):
    prediction_min: float
    interval: Interval
    scenario: str
    explanation: List[Contribution]
    baseline_min: float
    warnings: List[str]
    model_version: str


app = FastAPI(title="XC Ski Race Time Predictor", version=VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_methods=["GET", "POST"], allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "model_version": VERSION}


@app.get("/api/meta")
def meta():
    return {"fields": META_FIELDS, "model_version": VERSION, "n_train": META["n_train"]}


def _warnings(r: PredictRequest, bmi: float) -> List[str]:  # FR-6: inform, do not block
    w = []
    if r.racing_years_10y > r.racing_years_total:
        w.append("Seasons raced in the last 11 seasons is greater than total years of racing.")
    if r.races_completed_season > r.races_planned_season:
        w.append("Races completed this season is greater than races planned.")
    if r.wave == 1 and r.gender == "female":
        w.append("Wave 1 is the elite men's wave.")
    if r.wave == 2 and r.gender == "male":
        w.append("Wave 2 is the elite women's wave.")
    lo, hi = R["BMI"]
    if not lo <= bmi <= hi:
        w.append(f"BMI {bmi:.1f} is outside the range seen in the training data ({lo:.1f}-{hi:.1f}).")
    return w


@app.post("/api/predict", response_model=PredictResponse)
def predict(r: PredictRequest):
    scen = "A_with_wave" if r.wave is not None else "B_without_wave"
    m = MODEL[scen]
    bmi = r.weight_kg / r.height_m ** 2
    row = {COL[k]: v for k, v in r.model_dump().items() if k in COL}
    row["Gender1"] = 1.0 if r.gender == "male" else 0.0
    row["BMI"] = bmi
    x = np.array([[float(row[c]) for c in m.features]])
    pred = float(m.predict(x)[0])
    lo, hi = m.interval(x, pred)
    contrib, base = m.explain(x)
    shown = {**r.model_dump(), "bmi": round(bmi, 1)}
    expl = [{"feature": API_NAME[c], "label": LABEL[c], "value": shown[API_NAME[c]],
             "contribution_min": round(float(v), 2)} for c, v in zip(m.features, contrib[0])]
    expl.sort(key=lambda e: -abs(e["contribution_min"]))
    return {"prediction_min": round(pred, 1),
            "interval": {"lower": round(float(lo[0]), 1), "upper": round(float(hi[0]), 1),
                         "coverage": 1 - m.conformal["alpha"]},
            "scenario": scen, "explanation": expl, "baseline_min": round(base, 1),
            "warnings": _warnings(r, bmi), "model_version": VERSION}
