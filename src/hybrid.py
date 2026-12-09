"""Hybrid model candidates.

1) WaveMixedBoost  (GPBoost-style, Scenario A only)
   race_time = f(survey variables) + b_wave + e
   f  : gradient-boosted trees (fixed effects, non-linear)
   b_w: random intercept per starting wave (grouped random effect)
   Why: Section 3.2 showed that waves differ strongly in mean and spread. A random effect
   models the wave as a group with its own level, shrunk towards the overall mean when a
   wave has few skiers, instead of treating the wave code as an ordinary number.

2) TwoStageWave  (classification + regression, Scenarios A and B)
   Stage 1: a classifier estimates P(wave = k | survey) for k = 1..7.
   Stage 2: a regressor predicts race time from the survey variables plus these probabilities.
   Why: in Scenario B the wave is unknown, but the survey still carries information about
   which performance group a skier belongs to. Stage 1 extracts that information explicitly.
   Stage-1 probabilities for the training skiers are produced out-of-fold (cross_val_predict),
   so Stage 2 is trained on the same kind of noisy estimates it will see at test time.
   In Scenario A the true wave is also given to Stage 2.

Both follow the scikit-learn estimator API, so they run through the same nested-CV protocol.
"""
import numpy as np
from sklearn.base import BaseEstimator, RegressorMixin, clone
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor
from sklearn.svm import SVR
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

N_WAVES = 7


class WaveMixedBoost(BaseEstimator, RegressorMixin):
    """GPBoost: tree boosting for fixed effects + grouped random intercept for the wave.

    X: the last column must be the wave code (Scenario A feature order).
    """

    def __init__(self, num_boost_round=200, learning_rate=0.05, max_depth=2,
                 min_data_in_leaf=10, log_target=False, seed=0):
        self.num_boost_round = num_boost_round
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.min_data_in_leaf = min_data_in_leaf
        self.log_target = log_target
        self.seed = seed

    def fit(self, X, y):
        import gpboost as gpb
        X = np.asarray(X, float)
        y = np.asarray(y, float)
        Xf, g = X[:, :-1], X[:, -1].astype(int)
        t = np.log(y) if self.log_target else y
        self.gp_ = gpb.GPModel(group_data=g, likelihood="gaussian")
        data = gpb.Dataset(Xf, t)
        params = {"learning_rate": self.learning_rate, "max_depth": self.max_depth,
                  "min_data_in_leaf": self.min_data_in_leaf, "objective": "regression_l2",
                  "verbose": -1, "seed": self.seed, "num_threads": 1}
        self.booster_ = gpb.train(params=params, train_set=data, gp_model=self.gp_,
                                  num_boost_round=self.num_boost_round)
        return self

    def predict(self, X):
        X = np.asarray(X, float)
        Xf, g = X[:, :-1], X[:, -1].astype(int)
        out = self.booster_.predict(data=Xf, group_data_pred=g, predict_var=False, pred_latent=False)
        t = np.asarray(out["response_mean"], float)
        return np.exp(t) if self.log_target else t


class TwoStageWave(BaseEstimator, RegressorMixin):
    """Stage 1: wave classifier on survey variables. Stage 2: regressor on survey + P(wave).

    X: survey variables with the true wave as the LAST column, in both scenarios.
    During fit, the wave of the TRAINING skiers is used as the Stage-1 label (it is known
    for historical data). use_true_wave decides whether Stage 2 may also use it:
      Scenario A: use_true_wave=True  -> Stage 2 sees survey + P(wave) + true wave
      Scenario B: use_true_wave=False -> Stage 2 sees survey + P(wave) only
    In Scenario B, predict() never reads the wave column, so the test skiers' wave is unused.
    """

    def __init__(self, stage1=None, stage2=None, use_true_wave=False, log_target=False, seed=0):
        self.stage1 = stage1
        self.stage2 = stage2
        self.use_true_wave = use_true_wave
        self.log_target = log_target
        self.seed = seed

    def _s1(self):
        return clone(self.stage1) if self.stage1 is not None else GradientBoostingClassifier(
            n_estimators=150, max_depth=2, learning_rate=0.05, subsample=0.8, random_state=self.seed)

    def _s2(self):
        return clone(self.stage2) if self.stage2 is not None else GradientBoostingRegressor(
            n_estimators=300, max_depth=2, learning_rate=0.03, subsample=0.8, random_state=self.seed)

    def _stage2_X(self, Xs, proba, wave):
        expected_wave = proba @ np.arange(1, N_WAVES + 1)
        parts = [Xs, proba, expected_wave[:, None]]
        if self.use_true_wave:
            parts.append(wave[:, None])
        return np.hstack(parts)

    def fit(self, X, y):
        X = np.asarray(X, float)
        y = np.asarray(y, float)
        Xs, wave = X[:, :-1], X[:, -1].astype(int)
        self.s1_ = self._s1()
        cv = StratifiedKFold(5, shuffle=True, random_state=self.seed)
        oof = cross_val_predict(self.s1_, Xs, wave, cv=cv, method="predict_proba")
        self.s1_.fit(Xs, wave)
        self.classes_ = self.s1_.classes_
        P = np.zeros((len(Xs), N_WAVES))
        P[:, self.classes_ - 1] = oof
        t = np.log(y) if self.log_target else y
        self.s2_ = self._s2().fit(self._stage2_X(Xs, P, wave), t)
        return self

    def predict_wave_proba(self, X):
        X = np.asarray(X, float)
        P = np.zeros((len(X), N_WAVES))
        P[:, self.classes_ - 1] = self.s1_.predict_proba(X[:, :-1])
        return P

    def predict(self, X):
        X = np.asarray(X, float)
        Xs, wave = X[:, :-1], X[:, -1].astype(int)
        P = self.predict_wave_proba(X)
        t = self.s2_.predict(self._stage2_X(Xs, P, wave))
        return np.exp(t) if self.log_target else t


def svr_stage2():
    return Pipeline([("scale", StandardScaler()), ("model", SVR(C=300, epsilon=2, gamma="scale"))])


def get_hybrids(seed=0):
    """name -> (estimator, grid, scenario list). All take X with the wave as the LAST column."""
    return {
        "Hybrid-GPBoost": (WaveMixedBoost(seed=seed), {
            "num_boost_round": [100, 300], "learning_rate": [0.03, 0.1],
            "max_depth": [2, 3], "log_target": [False, True],
        }, ["A_with_wave"]),
        "Hybrid-TwoStage-GBM": (TwoStageWave(seed=seed), {
            "log_target": [False, True],
        }, ["A_with_wave", "B_without_wave"]),
        "Hybrid-TwoStage-SVR": (TwoStageWave(stage2=svr_stage2(), seed=seed), {
            "log_target": [False, True],
        }, ["A_with_wave", "B_without_wave"]),
    }


def get_hybrids_v2(seed=0):
    """Second round: hybrids tuned as widely as the baseline models (Table 3.5).

    - Two-stage GBM: the Stage-2 regressor gets exactly the GBM search space of the baselines
      (24 combinations), so any difference to the plain GBM comes from the wave probabilities.
    - GPBoost: 3 x 3 x 3 x 2 = 54 combinations.
    - Two-stage SVR is dropped (clearly worst in round 1).
    """
    s2 = GradientBoostingRegressor(n_estimators=300, max_depth=2, learning_rate=0.03,
                                   subsample=0.8, random_state=seed)
    return {
        "Hybrid-GPBoost-v2": (WaveMixedBoost(seed=seed), {
            "num_boost_round": [100, 300, 600], "learning_rate": [0.01, 0.03, 0.1],
            "max_depth": [1, 2, 3], "log_target": [False, True],
        }, ["A_with_wave"]),
        "Hybrid-TwoStage-GBM-v2": (TwoStageWave(stage2=s2, seed=seed), {
            "stage2__n_estimators": [300, 600, 1000], "stage2__max_depth": [1, 2],
            "stage2__learning_rate": [0.01, 0.03], "log_target": [False, True],
        }, ["A_with_wave", "B_without_wave"]),
    }
