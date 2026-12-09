"""Compare single models and PRE-REGISTERED equal-weight ensembles on identical folds.

The ensemble list below was fixed on 3 Dec 2026, before the round-3 results existed:
  E0 = GBM + MLP + SVR (current final model)
  E0 + each round-3 model, and E0 + all round-3 models.
Averaging out-of-fold predictions with fixed equal weights needs no tuning, so it adds no
information from the test folds.

Usage: python -m experiments.ensemble_eval
Output: results/ensemble_eval.csv
"""
import sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.stats import corrected_resampled_ttest  # noqa: E402

RES = ROOT / "results"
E0 = ["GradientBoosting", "MLP", "SVR"]
NEW = ["ARD-GRNN", "GP-ARD", "CatBoost", "TabPFN"]
BEST_SINGLE = {"A_with_wave": "GradientBoosting", "B_without_wave": "SVR"}


def fold_rmse(S, pred):
    e = (S.y_true - pred) ** 2
    return e.groupby([S.rep, S.fold]).mean().pow(0.5).sort_index()


def main():
    files = ["baselines_v2_predictions.csv", "hybrids_predictions.csv",
             "hybrids_v2_predictions.csv", "v3_predictions.csv"]
    d = pd.concat([pd.read_csv(RES / f) for f in files if (RES / f).exists()])
    W = d.pivot_table(index=["scenario", "rep", "fold", "idx", "y_true"],
                      columns="model", values="y_pred").reset_index()
    rows = []
    for scen, best in BEST_SINGLE.items():
        S = W[W.scenario == scen].dropna(axis=1, how="all")
        have = [m for m in NEW if m in S.columns]
        cands = {m: [m] for m in S.columns if m not in ("scenario", "rep", "fold", "idx", "y_true")}
        cands["Ensemble E0 (GBM+MLP+SVR)"] = E0
        for m in have:
            cands[f"E0 + {m}"] = E0 + [m]
        if have:
            cands["E0 + all round-3"] = E0 + have
        ref_best = fold_rmse(S, S[best])
        ref_e0 = fold_rmse(S, S[E0].mean(axis=1))
        for name, cols in cands.items():
            r = fold_rmse(S, S[cols].mean(axis=1))
            _, _, p_best = corrected_resampled_ttest(r.values, ref_best.values)
            _, _, p_e0 = corrected_resampled_ttest(r.values, ref_e0.values)
            rows.append({"scenario": scen, "model": name, "rmse": round(r.mean(), 2),
                         "sd": round(r.std(), 2), "diff_vs_best": round(r.mean() - ref_best.mean(), 2),
                         "p_vs_best": round(p_best, 3), "diff_vs_E0": round(r.mean() - ref_e0.mean(), 2),
                         "p_vs_E0": round(p_e0, 3)})
    out = pd.DataFrame(rows).sort_values(["scenario", "rmse"])
    out.to_csv(RES / "ensemble_eval.csv", index=False)
    pd.set_option("display.width", 200)
    print(out.to_string(index=False))


if __name__ == "__main__":
    main()
