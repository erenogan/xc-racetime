"""Train the final ensemble on ALL 369 skiers and save the files the backend loads.

Usage (from project root):
    python -m experiments.train_final
Needs: results/baselines_v2_predictions.csv (nested out-of-fold predictions, for the intervals)
Writes: backend/models/model_A.joblib, backend/models/model_B.joblib, backend/models/meta.json,
        results/final_model_report.json
The .joblib files contain training data (SVR support vectors, SHAP background), so they are
git-ignored like the raw data.
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import GridSearchCV, KFold

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.data import load_clean, SCENARIOS, TARGET  # noqa: E402
from src.models import get_baselines_v2  # noqa: E402
from src.final_model import EnsembleModel, conformal_halfwidth, ALPHA  # noqa: E402

VERSION = "1.0.0"
MEMBERS = ["GradientBoosting", "MLP", "SVR"]
OUT = ROOT / "backend" / "models"
RES = ROOT / "results"


def conformal_params(scen, df):
    p = pd.read_csv(RES / "baselines_v2_predictions.csv")
    p = p[(p.scenario == scen) & (p.rep == 0) & (p.model.isin(MEMBERS))]
    oof = p.pivot_table(index=["idx", "y_true"], columns="model", values="y_pred").reset_index()
    oof["pred"] = oof[MEMBERS].mean(axis=1)
    oof["res"] = (oof.y_true - oof.pred).abs()
    oof["wave"] = df.Wave.values[oof.idx.values]
    if scen == "A_with_wave":
        hw = {str(int(w)): conformal_halfwidth(g.res) for w, g in oof.groupby("wave")}
        return {"kind": "by_wave", "alpha": ALPHA, "halfwidth": hw,
                "n_calibration": int(len(oof)), "oof_rmse": float(np.sqrt(((oof.y_true - oof.pred) ** 2).mean()))}
    edges = np.quantile(oof.pred, [1 / 3, 2 / 3]).tolist()
    b = np.digitize(oof.pred, edges)
    hw = {str(int(k)): conformal_halfwidth(oof.res[b == k]) for k in range(3)}
    return {"kind": "by_predicted_tertile", "alpha": ALPHA, "edges": edges, "halfwidth": hw,
            "n_calibration": int(len(oof)), "oof_rmse": float(np.sqrt(((oof.y_true - oof.pred) ** 2).mean()))}


def main():
    df = load_clean()
    y = df[TARGET].values
    reg = get_baselines_v2(seed=0)
    OUT.mkdir(parents=True, exist_ok=True)
    report = {}
    for scen, feats in SCENARIOS.items():
        X = df[feats].values.astype(float)
        members, params = {}, {}
        for name in MEMBERS:
            est, grid = reg[name]
            gs = GridSearchCV(est, grid, cv=KFold(5, shuffle=True, random_state=100),
                              scoring="neg_root_mean_squared_error", n_jobs=-1).fit(X, y)
            members[name], params[name] = gs.best_estimator_, gs.best_params_
            print(f"{scen:15s} {name:16s} inner-CV RMSE {-gs.best_score_:6.2f}  {gs.best_params_}", flush=True)
        conf = conformal_params(scen, df)
        bg = df[feats].sample(60, random_state=0).values.astype(float)
        model = EnsembleModel(scen, feats, members, params, conf, bg, VERSION)
        key = "A" if scen.startswith("A") else "B"
        joblib.dump(model, OUT / f"model_{key}.joblib", compress=3)
        report[scen] = {"params": {k: {p: str(v) for p, v in d.items()} for k, d in params.items()},
                        "conformal": conf}
        print(f"{scen:15s} interval half-widths: {conf['halfwidth']}", flush=True)

    # field ranges for /api/meta = training-data minimum and maximum
    rng = df[SCENARIOS["A_with_wave"]].agg(["min", "max"]).T
    meta = {"version": VERSION, "n_train": int(len(df)),
            "ranges": {c: [float(rng.loc[c, "min"]), float(rng.loc[c, "max"])] for c in rng.index}}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2))
    (RES / "final_model_report.json").write_text(json.dumps(report, indent=2))
    print("saved to", OUT)


if __name__ == "__main__":
    main()
