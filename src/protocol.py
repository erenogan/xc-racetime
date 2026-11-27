"""Evaluation protocol: repeated nested cross-validation.

Outer loop  : 10-fold KFold  -> generalization error (test folds never seen during tuning)
Inner loop  : 5-fold KFold   -> hyperparameter selection (GridSearchCV on outer-train only)
Repetitions : 3, with fixed seeds

All models and both scenarios use IDENTICAL outer splits (same seeds), so per-fold
errors are paired and can be compared with the Wilcoxon signed-rank test.
"""
import time
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.model_selection import KFold, GridSearchCV
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score

OUTER_K, INNER_K, REPEATS = 10, 5, 3
SEEDS = [0, 1, 2]


def outer_splits(n, rep):
    return list(KFold(OUTER_K, shuffle=True, random_state=SEEDS[rep]).split(np.arange(n)))


def nested_cv(name, estimator, grid, X, y, scenario, n_jobs=-1):
    """Returns (fold_df, pred_df)."""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    fold_rows, pred_rows = [], []
    for rep in range(REPEATS):
        for k, (tr, te) in enumerate(outer_splits(len(y), rep)):
            t0 = time.time()
            if grid:
                inner = KFold(INNER_K, shuffle=True, random_state=100 + SEEDS[rep])
                gs = GridSearchCV(clone(estimator), grid, cv=inner,
                                  scoring="neg_root_mean_squared_error", n_jobs=n_jobs)
                gs.fit(X[tr], y[tr])
                model, params = gs.best_estimator_, gs.best_params_
            else:
                model, params = clone(estimator).fit(X[tr], y[tr]), {}
            p = model.predict(X[te])
            fold_rows.append({
                "model": name, "scenario": scenario, "rep": rep, "fold": k,
                "rmse": float(np.sqrt(mean_squared_error(y[te], p))),
                "mae": float(mean_absolute_error(y[te], p)),
                "r2": float(r2_score(y[te], p)),
                "best_params": str(params), "seconds": round(time.time() - t0, 2),
            })
            pred_rows += [{"model": name, "scenario": scenario, "rep": rep, "fold": k,
                           "idx": int(i), "y_true": float(t), "y_pred": float(q)}
                          for i, t, q in zip(te, y[te], p)]
    return pd.DataFrame(fold_rows), pd.DataFrame(pred_rows)


def summarize(folds: pd.DataFrame) -> pd.DataFrame:
    """Mean ± std over the 30 outer folds, plus pooled RMSE per repetition (mean over reps)."""
    g = folds.groupby(["scenario", "model"])
    out = g.agg(rmse_mean=("rmse", "mean"), rmse_std=("rmse", "std"),
                mae_mean=("mae", "mean"), r2_mean=("r2", "mean")).reset_index()
    return out.sort_values(["scenario", "rmse_mean"]).round(3)
