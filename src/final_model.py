"""Final prediction model used by the web application (Section 3.5.3 / Chapter 5).

EnsembleModel = equal-weight average of Gradient Boosting, MLP and SVR for one scenario.

Prediction interval (90 %): split-by-group conformal prediction on the NESTED out-of-fold
residuals of the same ensemble (results/baselines_v2_predictions.csv, repetition 0), so the
calibration residuals come from models that never saw the skier being scored.
  Scenario A: one half-width per starting wave (Mondrian conformal by wave).
  Scenario B: wave unknown -> one half-width per tertile of the predicted time.

Explanation: SHAP values from a permutation explainer on the ensemble prediction, with a
fixed background sample of training skiers. The contributions add up exactly to
prediction - baseline, where baseline is the mean prediction over the background.
"""
import numpy as np

ALPHA = 0.10


def conformal_halfwidth(abs_res, alpha=ALPHA):
    """Finite-sample conformal quantile: the ceil((n+1)(1-alpha))-th smallest residual."""
    r = np.sort(np.asarray(abs_res, float))
    n = len(r)
    k = int(np.ceil((n + 1) * (1 - alpha)))
    return float(r[min(k, n) - 1])


class EnsembleModel:
    def __init__(self, scenario, features, members, params, conformal, background, version):
        self.scenario = scenario
        self.features = list(features)
        self.members = members              # name -> fitted estimator
        self.params = params                # name -> chosen hyperparameters
        self.conformal = conformal          # dict, see fit script
        self.background = np.asarray(background, float)
        self.version = version
        self._explainer = None

    def predict(self, X):
        X = np.atleast_2d(np.asarray(X, float))
        return np.mean([m.predict(X) for m in self.members.values()], axis=0)

    def interval(self, X, pred=None):
        X = np.atleast_2d(np.asarray(X, float))
        pred = self.predict(X) if pred is None else np.atleast_1d(pred)
        c = self.conformal
        if c["kind"] == "by_wave":
            w = X[:, self.features.index("Wave")].round().astype(int)
            h = np.array([c["halfwidth"][str(int(v))] for v in w])
        else:  # by predicted-time bin
            b = np.digitize(pred, c["edges"])
            h = np.array([c["halfwidth"][str(int(v))] for v in b])
        return pred - h, pred + h

    def _get_explainer(self):
        if self._explainer is None:
            import shap
            masker = shap.maskers.Independent(self.background, max_samples=len(self.background))
            self._explainer = shap.explainers.Permutation(self.predict, masker)
        return self._explainer

    def explain(self, X, seed=0):
        """Returns (contributions [n, d], baseline)."""
        X = np.atleast_2d(np.asarray(X, float))
        ex = self._get_explainer()
        sv = ex(X, max_evals=2 * X.shape[1] + 1 + 10 * X.shape[1], seed=seed)
        return sv.values, float(np.atleast_1d(sv.base_values)[0])

    def __getstate__(self):  # do not pickle the cached explainer
        s = self.__dict__.copy()
        s["_explainer"] = None
        return s
