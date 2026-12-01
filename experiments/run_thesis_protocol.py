"""Arm 1: reproduce the thesis protocol for GRNN and measure how optimistic it is.

Usage: python -m experiments.run_thesis_protocol
Output: results/thesis_protocol_summary.csv, results/thesis_protocol_top_subsets.csv
"""
import sys
import time
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.data import load_clean, TARGET  # noqa: E402
from src.thesis_protocol import (FEATURES, MASKS, SUBSET_NAMES, HAS_WAVE, SIGMAS,  # noqa: E402
                                 cv_rmse_table, fold_sq_errors, best_of)
from sklearn.model_selection import KFold  # noqa: E402

RES = ROOT / "results"
FRESH_SEEDS = list(range(100, 120))   # 20 new 10-fold splits
OUTER_SEEDS = [0, 1, 2]               # same outer seeds as the main protocol


def single_config_rmse(X, y, i, j, seed):
    sse = 0.0
    for tr, te in KFold(10, shuffle=True, random_state=seed).split(X):
        sse += fold_sq_errors(X[tr], y[tr], X[te], y[te], MASKS[:, [i]], SIGMAS[[j]])[0, 0]
    return np.sqrt(sse / len(y))


def main():
    t0 = time.time()
    df = load_clean()
    X = df[FEATURES].values.astype(float)
    y = df[TARGET].values.astype(float)
    rows, tops = [], []
    scen = {"A_with_wave": np.ones(MASKS.shape[1], bool), "B_without_wave": ~HAS_WAVE}

    # 1) reproduce: one 10-fold split, best of all subsets x sigmas
    table0 = cv_rmse_table(X, y, seed=0)
    for s, allowed in scen.items():
        i, j, r = best_of(table0, allowed)
        # 2) fresh folds: the selected configuration on 20 new splits
        fresh = [single_config_rmse(X, y, i, j, sd) for sd in FRESH_SEEDS]
        # how much does the "best" depend on the split? best-of on each fresh split
        rows.append({"scenario": s, "analysis": "1_reproduce_best_of_one_split", "rmse": r,
                     "detail": f"{SUBSET_NAMES[i]} | sigma={SIGMAS[j]}", "n_models_compared": int(allowed.sum()) * len(SIGMAS)})
        rows.append({"scenario": s, "analysis": "2_selected_model_on_20_fresh_splits", "rmse": float(np.mean(fresh)),
                     "detail": f"sd={np.std(fresh):.2f}, min={np.min(fresh):.2f}, max={np.max(fresh):.2f}", "n_models_compared": 1})
        t = np.where(allowed[:, None], table0, np.inf).min(axis=1)
        order = np.argsort(t)[:10]
        tops += [{"scenario": s, "rank": k + 1, "subset": "base4+" + SUBSET_NAMES[o], "rmse": t[o]} for k, o in enumerate(order)]
        # median model: what a random subset would get
        rows.append({"scenario": s, "analysis": "0_median_over_all_subsets", "rmse": float(np.median(t[allowed])),
                     "detail": "median of best-sigma RMSE over all allowed subsets", "n_models_compared": int(allowed.sum())})
    print(f"reproduce + fresh done in {time.time()-t0:.0f}s", flush=True)

    # 3) nested: the whole selection procedure inside an outer 10-fold x 3 repeats
    #    (the inner table is computed once per outer fold and used for both scenarios)
    outer = {s: [] for s in scen}
    for rep in OUTER_SEEDS:
        for k, (tr, te) in enumerate(KFold(10, shuffle=True, random_state=rep).split(X)):
            inner = cv_rmse_table(X[tr], y[tr], seed=100 + rep, k=5)
            for s, allowed in scen.items():
                i, j, _ = best_of(inner, allowed)
                sse = fold_sq_errors(X[tr], y[tr], X[te], y[te], MASKS[:, [i]], SIGMAS[[j]])[0, 0]
                outer[s].append(np.sqrt(sse / len(te)))
            print(f"nested rep {rep} fold {k} done ({time.time()-t0:.0f}s)", flush=True)
    for s, allowed in scen.items():
        rows.append({"scenario": s, "analysis": "3_nested_cv_of_whole_procedure", "rmse": float(np.mean(outer[s])),
                     "detail": f"sd over 30 outer folds={np.std(outer[s], ddof=1):.2f}", "n_models_compared": int(allowed.sum()) * len(SIGMAS)})
    pd.DataFrame({s: v for s, v in outer.items()}).to_csv(RES / "thesis_protocol_nested_folds.csv", index=False)

    out = pd.DataFrame(rows).sort_values(["scenario", "analysis"])
    RES.mkdir(exist_ok=True)
    out.to_csv(RES / "thesis_protocol_summary.csv", index=False)
    pd.DataFrame(tops).to_csv(RES / "thesis_protocol_top_subsets.csv", index=False)
    pd.set_option("display.width", 200); pd.set_option("display.max_colwidth", 90)
    print(out.round(2).to_string(index=False))


if __name__ == "__main__":
    main()
