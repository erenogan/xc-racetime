"""Third round of candidate models (run with experiments/run_v3.py).

Chosen because they may make DIFFERENT errors from the round-2 models, whose errors are
0.86-0.95 correlated (Section 7.1). All are evaluated with the same nested protocol.

ARDGRNN   GRNN with a separate sigma per variable (as DTREG's "Sigma for each variable"),
          sigmas fitted by minimising the leave-one-out error on the TRAINING fold only.
TabPFN    Pre-trained transformer for small tabular data (no tuning). Optional dependency.
ARDGP     Gaussian process with one length scale per variable (ARD) + noise term.
CatBoost  Ordered gradient boosting, tuned over a small grid.
"""
import numpy as np
from scipy.optimize import minimize
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import ConstantKernel, RBF, WhiteKernel

from src.models import LogTarget


class ARDGRNN(BaseEstimator, RegressorMixin):
    """GRNN (Specht, 1991) with one smoothing factor per standardised variable.

    The sigmas are found by L-BFGS-B on the leave-one-out MSE of the training data, starting
    from the best single sigma. Lower bound min_sigma keeps the model from becoming brittle;
    in addition, distances are shifted by their row minimum, so a test point far from all
    training points falls back to its nearest neighbours instead of producing a nonsense value.
    """

    def __init__(self, min_sigma=0.05, max_sigma=20.0, maxiter=200):
        self.min_sigma = min_sigma
        self.max_sigma = max_sigma
        self.maxiter = maxiter

    @staticmethod
    def _weights(A):
        A = A - A.min(axis=1, keepdims=True)
        return np.exp(-A)

    def _loo(self, theta, D, y):
        s2 = np.exp(2 * theta)                       # sigma^2 per variable
        A = (D / (2 * s2)).sum(axis=2)               # n x n
        np.fill_diagonal(A, np.inf)
        W = self._weights(A)
        P = W / W.sum(axis=1, keepdims=True)
        pred = P @ y
        r = pred - y
        loss = np.mean(r ** 2)
        # d pred_i / d theta_j = sum_k P_ik (y_k - pred_i) D_ikj / sigma_j^2
        M = P * (y[None, :] - pred[:, None])
        grad = (2.0 / len(y)) * np.einsum("i,ik,ikj->j", r, M, D) / s2
        return loss, grad

    def fit(self, X, y):
        X = np.asarray(X, float)
        y = np.asarray(y, float)
        self.scaler_ = StandardScaler().fit(X)
        Xs = self.scaler_.transform(X)
        D = (Xs[:, None, :] - Xs[None, :, :]) ** 2
        d = Xs.shape[1]
        lo, hi = np.log(self.min_sigma), np.log(self.max_sigma)
        # start: best common sigma on a coarse grid
        best = min(((self._loo(np.full(d, np.log(s)), D, y)[0], s)
                    for s in np.geomspace(0.1, 3, 16)), key=lambda t: t[0])
        res = minimize(self._loo, np.full(d, np.log(best[1])), args=(D, y), jac=True,
                       method="L-BFGS-B", bounds=[(lo, hi)] * d,
                       options={"maxiter": self.maxiter})
        self.sigma_ = np.exp(res.x)
        self.X_, self.y_ = Xs, y
        return self

    def predict(self, X):
        Xs = self.scaler_.transform(np.asarray(X, float))
        D = (Xs[:, None, :] - self.X_[None, :, :]) ** 2
        A = (D / (2 * self.sigma_ ** 2)).sum(axis=2)
        W = self._weights(A)
        return (W @ self.y_) / W.sum(axis=1)


class ARDGP(BaseEstimator, RegressorMixin):
    """Gaussian process regression with an ARD RBF kernel and a white-noise term."""

    def __init__(self, n_restarts=2, seed=0):
        self.n_restarts = n_restarts
        self.seed = seed

    def fit(self, X, y):
        import warnings
        from sklearn.exceptions import ConvergenceWarning
        warnings.filterwarnings("ignore", category=ConvergenceWarning)  # length scale at its upper bound = variable switched off (intended ARD behaviour)
        X = np.asarray(X, float)
        d = X.shape[1]
        kernel = (ConstantKernel(1.0, (1e-2, 1e2)) * RBF(np.ones(d), (1e-2, 1e3))
                  + WhiteKernel(0.3, (1e-3, 2.0)))
        self.model_ = Pipeline([
            ("scale", StandardScaler()),
            ("gp", GaussianProcessRegressor(kernel=kernel, normalize_y=True,
                                            n_restarts_optimizer=self.n_restarts,
                                            random_state=self.seed)),
        ]).fit(X, np.asarray(y, float))
        return self

    def predict(self, X):
        return self.model_.predict(np.asarray(X, float))


def get_models_v3(seed=0):
    """name -> (estimator, grid, n_jobs). Empty grid = no inner tuning (model tunes itself
    on the training fold, so the outer test fold is still never seen)."""
    models = {
        "ARD-GRNN": (ARDGRNN(), {}, -1),
        "GP-ARD": (ARDGP(seed=seed), {}, -1),
    }
    try:
        from catboost import CatBoostRegressor
        cb = CatBoostRegressor(verbose=0, thread_count=1, random_seed=seed, allow_writing_files=False)
        models["CatBoost"] = (LogTarget(cb), {
            "estimator__depth": [4, 6], "estimator__learning_rate": [0.03, 0.1],
            "estimator__iterations": [300, 800], "estimator__l2_leaf_reg": [3, 10],
            "log_target": [False, True],
        }, -1)
    except ImportError:
        print("catboost not installed -> CatBoost skipped (pip install catboost)")
    try:
        from tabpfn import TabPFNRegressor
        models["TabPFN"] = (TabPFNRegressor(random_state=seed), {}, 1)
    except ImportError:
        print("tabpfn not installed -> TabPFN skipped (pip install tabpfn)")
    return models
