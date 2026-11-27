"""Run all baseline models under the nested-CV protocol for both scenarios.

Usage (from project root):  python -m experiments.run_baselines
Outputs: results/baselines_folds.csv, results/baselines_predictions.csv, results/baselines_summary.csv
"""
import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.data import load_clean, SCENARIOS, TARGET, CLEANING_LOG  # noqa: E402
from src.models import get_baselines  # noqa: E402
from src.protocol import nested_cv, summarize  # noqa: E402

RES = ROOT / "results"


def main(only=None):
    df = load_clean()
    print("\n".join(CLEANING_LOG))
    y = df[TARGET].values
    folds, preds = [], []
    done = set()
    if (RES / "baselines_folds.csv").exists():  # resume: keep finished (scenario, model) pairs
        f0 = pd.read_csv(RES / "baselines_folds.csv"); p0 = pd.read_csv(RES / "baselines_predictions.csv")
        folds.append(f0); preds.append(p0)
        done = set(zip(f0.scenario, f0.model))
        print("resuming, already done:", sorted(done))
    for scen, feats in SCENARIOS.items():
        for name, (est, grid) in get_baselines().items():
            if (only and name not in only) or (scen, name) in done:
                continue
            f, p = nested_cv(name, est, grid, df[feats].values, y, scen)
            print(f"{scen:15s} {name:16s} RMSE {f.rmse.mean():6.2f} ± {f.rmse.std():5.2f}", flush=True)
            folds.append(f); preds.append(p)
            # save after every model so an interruption never loses finished work
            RES.mkdir(exist_ok=True)
            pd.concat(folds).to_csv(RES / "baselines_folds.csv", index=False)
            pd.concat(preds).to_csv(RES / "baselines_predictions.csv", index=False)
    folds, preds = pd.concat(folds), pd.concat(preds)
    s = summarize(folds)
    s.to_csv(RES / "baselines_summary.csv", index=False)
    print(s.to_string(index=False))


if __name__ == "__main__":
    main(sys.argv[1:] or None)
