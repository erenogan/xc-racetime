"""Round 3: new model families under the same nested-CV protocol and splits.

Usage (from project root):
    python -m experiments.run_v3              # all available models
    python -m experiments.run_v3 ARD-GRNN     # only some models
Outputs: results/v3_folds.csv, results/v3_predictions.csv (resumable)
Then:    python -m experiments.ensemble_eval
"""
import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.data import load_clean, SCENARIOS, TARGET, CLEANING_LOG  # noqa: E402
from src.models_v3 import get_models_v3  # noqa: E402
from src.protocol import nested_cv  # noqa: E402

RES = ROOT / "results"


def main(only=None):
    df = load_clean()
    print("\n".join(CLEANING_LOG))
    y = df[TARGET].values
    folds, preds, done = [], [], set()
    if (RES / "v3_folds.csv").exists():
        f0 = pd.read_csv(RES / "v3_folds.csv"); p0 = pd.read_csv(RES / "v3_predictions.csv")
        folds.append(f0); preds.append(p0); done = set(zip(f0.scenario, f0.model))
        print("resuming, already done:", sorted(done))
    for name, (est, grid, n_jobs) in get_models_v3().items():
        for scen, feats in SCENARIOS.items():
            if (only and name not in only) or (scen, name) in done:
                continue
            try:
                f, p = nested_cv(name, est, grid, df[feats].values, y, scen, n_jobs=n_jobs)
            except Exception as e:  # one failing model must not stop the night run
                print(f"{scen:15s} {name:10s} FAILED: {type(e).__name__}: {e}", flush=True)
                continue
            print(f"{scen:15s} {name:10s} RMSE {f.rmse.mean():6.2f} ± {f.rmse.std():5.2f}", flush=True)
            folds.append(f); preds.append(p)
            RES.mkdir(exist_ok=True)
            pd.concat(folds).to_csv(RES / "v3_folds.csv", index=False)
            pd.concat(preds).to_csv(RES / "v3_predictions.csv", index=False)


if __name__ == "__main__":
    main(sys.argv[1:] or None)
