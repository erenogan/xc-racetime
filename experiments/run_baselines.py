"""Run all baseline models under the nested-CV protocol for both scenarios.

Usage (from project root):
    python -m experiments.run_baselines            # v1 grids  -> results/baselines_*.csv
    python -m experiments.run_baselines --v2       # v2 grids  -> results/baselines_v2_*.csv
    python -m experiments.run_baselines --v2 GRNN  # only some models
"""
import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.data import load_clean, SCENARIOS, TARGET, CLEANING_LOG  # noqa: E402
from src.models import get_baselines, get_baselines_v2  # noqa: E402
from src.protocol import nested_cv, summarize  # noqa: E402

RES = ROOT / "results"


def main(only=None, v2=False):
    tag = "baselines_v2" if v2 else "baselines"
    registry = get_baselines_v2() if v2 else get_baselines()
    df = load_clean()
    print("\n".join(CLEANING_LOG))
    y = df[TARGET].values
    folds, preds = [], []
    done = set()
    if (RES / f"{tag}_folds.csv").exists():  # resume: keep finished (scenario, model) pairs
        f0 = pd.read_csv(RES / f"{tag}_folds.csv"); p0 = pd.read_csv(RES / f"{tag}_predictions.csv")
        folds.append(f0); preds.append(p0)
        done = set(zip(f0.scenario, f0.model))
        print("resuming, already done:", sorted(done))
    for scen, feats in SCENARIOS.items():
        for name, (est, grid) in registry.items():
            if (only and name not in only) or (scen, name) in done:
                continue
            f, p = nested_cv(name, est, grid, df[feats].values, y, scen)
            print(f"{scen:15s} {name:16s} RMSE {f.rmse.mean():6.2f} ± {f.rmse.std():5.2f}", flush=True)
            folds.append(f); preds.append(p)
            # save after every model so an interruption never loses finished work
            RES.mkdir(exist_ok=True)
            pd.concat(folds).to_csv(RES / f"{tag}_folds.csv", index=False)
            pd.concat(preds).to_csv(RES / f"{tag}_predictions.csv", index=False)
    folds, preds = pd.concat(folds), pd.concat(preds)
    s = summarize(folds)
    s.to_csv(RES / f"{tag}_summary.csv", index=False)
    print(s.to_string(index=False))


if __name__ == "__main__":
    args = sys.argv[1:]
    v2 = "--v2" in args
    names = [a for a in args if a != "--v2"]
    main(names or None, v2=v2)
