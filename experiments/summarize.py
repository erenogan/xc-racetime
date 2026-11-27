"""Summary table: mean ± std of RMSE / MAE / R2 per scenario and model, plus a
corrected resampled t-test of every model against the best model of its scenario.

Usage: python -m experiments.summarize [results/<name>_folds.csv ...]
"""
import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.stats import corrected_resampled_ttest, wilcoxon_p  # noqa: E402
from src.protocol import OUTER_K, REPEATS  # noqa: E402


def main(paths):
    folds = pd.concat([pd.read_csv(p) for p in paths])
    rows = []
    for scen, g in folds.groupby("scenario"):
        means = g.groupby("model").rmse.mean().sort_values()
        best = means.index[0]
        ref = g[g.model == best].sort_values(["rep", "fold"]).rmse.values
        for m in means.index:
            gm = g[g.model == m].sort_values(["rep", "fold"])
            row = {"scenario": scen, "model": m,
                   "RMSE": f"{gm.rmse.mean():.2f} ± {gm.rmse.std():.2f}",
                   "MAE": f"{gm.mae.mean():.2f}", "R2": f"{gm.r2.mean():.3f}"}
            if m == best:
                row.update(diff_vs_best="best", p_corrected="—", p_wilcoxon="—")
            else:
                d, t, p = corrected_resampled_ttest(gm.rmse.values, ref, OUTER_K, REPEATS)
                row.update(diff_vs_best=f"+{d:.2f}", p_corrected=f"{p:.3f}",
                           p_wilcoxon=f"{wilcoxon_p(gm.rmse.values, ref):.3f}")
            rows.append(row)
    out = pd.DataFrame(rows)
    out.to_csv(ROOT / "results" / "summary_table.csv", index=False)
    print(out.to_string(index=False))


if __name__ == "__main__":
    main(sys.argv[1:] or [ROOT / "results" / "baselines_folds.csv"])
