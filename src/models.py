"""Baseline models and their hyperparameter grids.

The first four reproduce the method families used in Daneshvar (2021);
Ridge / RandomForest / GradientBoosting are added as modern reference points.
"""
import numpy as np
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import Ridge
from sklearn.svm import SVR
from sklearn.neural_network import MLPRegressor
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor


class GRNN(BaseEstimator, RegressorMixin):
    """General Regression Neural Network (Specht, 1991).

    Prediction = Gaussian-kernel weighted average of training targets.
    Single hyperparameter: sigma (kernel width). Inputs must be standardized.
    """

    def __init__(self, sigma: float = 0.5):
        self.sigma = sigma

    def fit(self, X, y):
        self.X_ = np.asarray(X, dtype=float)
        self.y_ = np.asarray(y, dtype=float)
        return self

    def predict(self, X):
        X = np.asarray(X, dtype=float)
        d2 = ((X[:, None, :] - self.X_[None, :, :]) ** 2).sum(-1)
        # subtract row-min for numerical stability (does not change the weighted average)
        logw = -(d2 - d2.min(axis=1, keepdims=True)) / (2 * self.sigma ** 2)
        w = np.exp(logw)
        return (w @ self.y_) / w.sum(axis=1)


def scaled(est):
    return Pipeline([("scale", StandardScaler()), ("model", est)])


def get_baselines(seed: int = 0):
    """name -> (estimator, param_grid). Grid keys use the 'model__' prefix."""
    return {
        "GRNN": (scaled(GRNN()), {"model__sigma": [0.2, 0.3, 0.5, 0.75, 1.0, 1.5, 2.0]}),
        "SVR": (scaled(SVR(kernel="rbf")), {
            "model__C": [10, 30, 100, 300],
            "model__gamma": ["scale", 0.01, 0.03, 0.1],
            "model__epsilon": [0.5, 2, 5],
        }),
        # lbfgs suits small data; max_iter=1000 acts as early stopping (3000 did not converge either)
        "MLP": (scaled(MLPRegressor(solver="lbfgs", max_iter=1000, random_state=seed)), {
            "model__hidden_layer_sizes": [(8,), (16,), (16, 8)],
            "model__alpha": [0.1, 1.0, 10.0],
        }),
        "DecisionTree": (DecisionTreeRegressor(random_state=seed), {
            "max_depth": [2, 3, 4, 5, 6, None],
            "min_samples_leaf": [1, 5, 10, 20],
        }),
        "Ridge": (scaled(Ridge()), {"model__alpha": list(np.logspace(-3, 3, 13))}),
        "RandomForest": (RandomForestRegressor(n_estimators=200, random_state=seed, n_jobs=1), {
            "max_features": [0.33, 0.66],
            "min_samples_leaf": [1, 5, 10],
        }),
        "GradientBoosting": (GradientBoostingRegressor(random_state=seed), {
            "max_depth": [2, 3],
            "n_estimators": [100, 300],
            "learning_rate": [0.03, 0.1],
            "subsample": [0.8, 1.0],
        }),
    }


# ---------------------------------------------------------------------------
# Baseline v2: wider grids, log-target option for every model, and Relief-F
# feature selection INSIDE the inner CV loop for the distance-based models.
# Why v2: in v1 most models chose values at the edge of their grid (see
# results/baselines_folds.csv), so the grids were too narrow, and the log target
# had only been given to the hybrid models. A hybrid must be compared with
# baselines that had the same chance to be tuned well.
# ---------------------------------------------------------------------------
from sklearn.base import TransformerMixin


class LogTarget(BaseEstimator, RegressorMixin):
    """Fits the wrapped model on log(y) when log_target=True and returns exp(prediction)."""

    def __init__(self, estimator=None, log_target=False):
        self.estimator = estimator
        self.log_target = log_target

    def fit(self, X, y):
        from sklearn.base import clone
        y = np.asarray(y, float)
        self.est_ = clone(self.estimator).fit(X, np.log(y) if self.log_target else y)
        return self

    def predict(self, X):
        p = self.est_.predict(X)
        return np.exp(p) if self.log_target else p


class ReliefSelect(BaseEstimator, TransformerMixin):
    """Keeps the k features ranked highest by Relief-F (as in Daneshvar, 2021).
    Fitted on the training fold only, so the test fold never influences the selection.
    k=None keeps all features."""

    def __init__(self, k=None, n_neighbors=10):
        self.k = k
        self.n_neighbors = n_neighbors

    def fit(self, X, y):
        X = np.asarray(X, float)
        if self.k is None or self.k >= X.shape[1]:
            self.idx_ = np.arange(X.shape[1])
            return self
        from skrebate import ReliefF
        r = ReliefF(n_neighbors=self.n_neighbors, n_features_to_select=self.k)
        r.fit(X, np.asarray(y, float))
        self.idx_ = np.sort(np.argsort(r.feature_importances_)[::-1][: self.k])
        return self

    def transform(self, X):
        return np.asarray(X, float)[:, self.idx_]


def _sel(model):
    return Pipeline([("scale", StandardScaler()), ("relief", ReliefSelect()), ("model", model)])


def get_baselines_v2(seed: int = 0):
    L = [False, True]
    return {
        "GRNN": (LogTarget(_sel(GRNN())), {
            "estimator__relief__k": [5, 8, 11, None],
            "estimator__model__sigma": [0.2, 0.3, 0.5, 0.75, 1.0, 1.5, 2.0],
            "log_target": L}),
        "SVR": (LogTarget(_sel(SVR(kernel="rbf"))), {
            "estimator__relief__k": [8, 11, None],
            "estimator__model__C": [100, 300, 1000, 3000],
            "estimator__model__gamma": ["scale", 0.01, 0.03],
            "estimator__model__epsilon": [0.5, 2],
            "log_target": L}),
        "MLP": (LogTarget(_sel(MLPRegressor(solver="lbfgs", max_iter=1000, random_state=seed))), {
            "estimator__relief__k": [8, 11, None],
            "estimator__model__hidden_layer_sizes": [(4,), (8,)],
            "estimator__model__alpha": [3.0, 10.0, 30.0, 100.0],
            "log_target": L}),
        "DecisionTree": (LogTarget(DecisionTreeRegressor(random_state=seed)), {
            "estimator__max_depth": [3, 4, 5, 6],
            "estimator__min_samples_leaf": [10, 20, 30, 40],
            "log_target": L}),
        "Ridge": (LogTarget(scaled(Ridge())), {
            "estimator__model__alpha": list(np.logspace(-3, 3, 13)),
            "log_target": L}),
        "RandomForest": (LogTarget(RandomForestRegressor(n_estimators=300, random_state=seed, n_jobs=1)), {
            "estimator__max_features": [0.33, 0.5, 0.66, 1.0],
            "estimator__min_samples_leaf": [3, 5, 10],
            "log_target": L}),
        "GradientBoosting": (LogTarget(GradientBoostingRegressor(random_state=seed)), {
            "estimator__n_estimators": [300, 600, 1000],
            "estimator__max_depth": [1, 2],
            "estimator__learning_rate": [0.01, 0.03],
            "estimator__subsample": [0.8],
            "log_target": L}),
    }
