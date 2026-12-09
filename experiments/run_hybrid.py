"""Run the hybrid candidates under the SAME nested-CV protocol and splits as the baselines.

Usage (from project root):  python -m experiments.run_hybrid [--v2]
Outputs: results/hybrids_folds.csv, results/hybrids_predictions.csv (resumable)
Then:    python -m experiments.summarize results/baselines_folds.csv results/hybrids_folds.csv
"""
import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.data import load_clean, FEATURES_WITH_WAVE, TARGET, CLEANING_LOG  # noqa: E402
from src.hybrid import get_hybrids, get_hybrids_v2  # noqa: E402
from src.protocol import nested_cv  # noqa: E402

RES = ROOT / "results"


def main(only=None, v2=False):
    tag = "hybrids_v2" if v2 else "hybrids"
    df = load_clean()
    print("\n".join(CLEANING_LOG))
    X = df[FEATURES_WITH_WAVE].values  # wave is the last column; TwoStage ignores it at test time in Scenario B
    y = df[TARGET].values
    folds, preds, done = [], [], set()
    if (RES / f"{tag}_folds.csv").exists():
        f0 = pd.read_csv(RES / f"{tag}_folds.csv"); p0 = pd.read_csv(RES / f"{tag}_predictions.csv")
        folds.append(f0); preds.append(p0); done = set(zip(f0.scenario, f0.model))
        print("resuming, already done:", sorted(done))
    for name, (est, grid, scenarios) in (get_hybrids_v2() if v2 else get_hybrids()).items():
        for scen in scenarios:
            if (only and name not in only) or (scen, name) in done:
                continue
            e = est
            if "TwoStage" in name:
                e = est.set_params(use_true_wave=(scen == "A_with_wave"))
            f, p = nested_cv(name, e, grid, X, y, scen)
            print(f"{scen:15s} {name:24s} RMSE {f.rmse.mean():6.2f} ± {f.rmse.std():5.2f}", flush=True)
            folds.append(f); preds.append(p)
            RES.mkdir(exist_ok=True)
            pd.concat(folds).to_csv(RES / f"{tag}_folds.csv", index=False)
            pd.concat(preds).to_csv(RES / f"{tag}_predictions.csv", index=False)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--v2"]
    main(args or None, v2="--v2" in sys.argv)
