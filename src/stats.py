"""Statistical comparison of two models evaluated with repeated k-fold CV on the SAME splits.

Corrected resampled t-test (Nadeau & Bengio, 2003), in the repeated k-fold form
of Bouckaert & Frank (2004):

    t = mean(d) / sqrt( (1/(k*r) + n_test/n_train) * var(d) ),   df = k*r - 1

d = per-fold difference in error between two models (k folds x r repeats).
Why the correction: the training sets of different folds overlap heavily, so the
per-fold differences are not independent. A plain paired t-test (or Wilcoxon) on
them underestimates the variance and reports differences as significant too often.
The n_test/n_train term inflates the variance to account for that overlap.
"""
import numpy as np
from scipy import stats


def corrected_resampled_ttest(err_a, err_b, k=10, r=3):
    """Two-sided p-value for H0: models A and B have equal expected error.

    err_a, err_b: per-fold errors (e.g. RMSE), aligned by (rep, fold), length k*r.
    Returns (mean difference A - B, t statistic, p-value).
    """
    d = np.asarray(err_a, float) - np.asarray(err_b, float)
    n = len(d)
    assert n == k * r, f"expected {k*r} paired folds, got {n}"
    ratio = 1.0 / (k - 1)  # n_test / n_train for k-fold
    var = d.var(ddof=1)
    if var == 0:
        return float(d.mean()), 0.0, 1.0
    t = d.mean() / np.sqrt((1.0 / n + ratio) * var)
    p = 2 * stats.t.sf(abs(t), df=n - 1)
    return float(d.mean()), float(t), float(p)


def wilcoxon_p(err_a, err_b):
    """Uncorrected Wilcoxon signed-rank p-value, reported only as a secondary check."""
    return float(stats.wilcoxon(err_a, err_b).pvalue)
