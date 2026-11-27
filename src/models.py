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
