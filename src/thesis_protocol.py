"""Reproduction of the evaluation protocol of Daneshvar (2021), Section 3.1, for GRNN.

Thesis protocol ("regular model creation"):
  * every model contains the four personal variables: age, sex, height, weight;
  * on top of them, every non-empty combination of the 11 remaining survey variables
    (incl. the starting wave) is tried: 11 + 55 + ... + 1 = 2,047 models;
  * each model is evaluated with ONE 10-fold cross-validation, and the best RMSE is reported;
  * hyperparameters (GRNN sigma) are also chosen on that same cross-validation.

This module evaluates all 2,047 subsets x all sigma values on one set of folds in a single
vectorised pass, which makes three analyses cheap:
  1. reproduce  : best-of-2,047 RMSE on one 10-fold split (the thesis-style number)
  2. fresh folds : the selected subset+sigma re-evaluated on new, different 10-fold splits
  3. nested     : the WHOLE selection procedure run inside an outer CV loop (honest estimate)
"""
from itertools import combinations
import numpy as np
from sklearn.model_selection import KFold

BASE = ["Age", "Gender1", "SRBH", "SRBM"]
CANDIDATES = ["Wave", "BMT5", "BMT10", "YRS10", "YRSALL", "HrsXC", "HrsSP", "HrsOther",
              "HrsTot", "RaceComp", "RacePlnd"]
FEATURES = BASE + CANDIDATES                     # column order used below
SIGMAS = np.round(np.geomspace(0.1, 3.0, 16), 4)  # GRNN smoothing values searched


def all_subsets():
    """Binary mask matrix (15 features x 2047 models) and readable names."""
    masks, names = [], []
    for k in range(1, len(CANDIDATES) + 1):
        for combo in combinations(range(len(CANDIDATES)), k):
            m = np.zeros(len(FEATURES), dtype=np.float32)
            m[: len(BASE)] = 1
            m[[len(BASE) + c for c in combo]] = 1
            masks.append(m)
            names.append("+".join(CANDIDATES[c] for c in combo))
    return np.stack(masks, axis=1), names


MASKS, SUBSET_NAMES = all_subsets()
HAS_WAVE = MASKS[len(BASE) + CANDIDATES.index("Wave")] == 1


def fold_sq_errors(Xtr, ytr, Xte, yte, masks=MASKS, sigmas=SIGMAS):
    """Sum of squared errors on one test fold for every (subset, sigma).

    Returns array (n_subsets, n_sigmas). Inputs are standardised with training-fold statistics.
    """
    mu, sd = Xtr.mean(0), Xtr.std(0)
    sd[sd == 0] = 1
    A, B = (Xtr - mu) / sd, (Xte - mu) / sd
    D = ((B[:, None, :] - A[None, :, :]) ** 2).astype(np.float32)   # (nte, ntr, p)
    dist = D @ masks                                                  # (nte, ntr, nsub)
    dmin = dist.min(axis=1, keepdims=True)                            # stability shift per test point
    out = np.empty((masks.shape[1], len(sigmas)))
    for j, s in enumerate(sigmas):
        W = np.exp(-(dist - dmin) / (2 * s * s))                      # (nte, ntr, nsub)
        pred = np.einsum("tns,n->ts", W, ytr) / W.sum(axis=1)         # (nte, nsub)
        out[:, j] = ((pred - yte[:, None]) ** 2).sum(axis=0)
    return out


def cv_rmse_table(X, y, seed, k=10, masks=MASKS):
    """RMSE (pooled over the k folds) for every (subset, sigma) on one k-fold split."""
    sse = np.zeros((masks.shape[1], len(SIGMAS)))
    for tr, te in KFold(k, shuffle=True, random_state=seed).split(X):
        sse += fold_sq_errors(X[tr], y[tr], X[te], y[te], masks)
    return np.sqrt(sse / len(y))


def best_of(table, allowed):
    """Index of best (subset, sigma) among allowed subsets."""
    t = np.where(allowed[:, None], table, np.inf)
    i, j = np.unravel_index(np.argmin(t), t.shape)
    return i, j, t[i, j]
