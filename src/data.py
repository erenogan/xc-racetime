"""Data loading and cleaning for the 2013 Boulder Mountain Tour (BMT) survey dataset.

Every cleaning decision is recorded in CLEANING_LOG so it can be reported in Chapter 3.3.
"""
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "bmt2013_survey.xlsx"
PROCESSED = ROOT / "data" / "processed" / "bmt2013_clean.csv"

TARGET = "RaceTime"  # minutes (Data Key says hours, but values 69-214 and the PhD thesis confirm minutes)

# Gender2 is a duplicate of Gender1 as text -> dropped.
FEATURES_NO_WAVE = [
    "Age", "SRBH", "SRBM", "BMI", "Gender1",
    "BMT5", "BMT10", "YRS10", "YRSALL",
    "HrsXC", "HrsSP", "HrsOther", "HrsTot",
    "RaceComp", "RacePlnd",
]
FEATURES_WITH_WAVE = FEATURES_NO_WAVE + ["Wave"]

SCENARIOS = {
    "A_with_wave": FEATURES_WITH_WAVE,    # skier registered for BMT, wave known
    "B_without_wave": FEATURES_NO_WAVE,   # any skier, non-exercise prediction
}

CLEANING_LOG = []


def load_raw() -> pd.DataFrame:
    return pd.read_excel(RAW, sheet_name="Reduced Survey Data")


def clean(df: pd.DataFrame) -> pd.DataFrame:
    CLEANING_LOG.clear()
    df = df.copy()
    n0 = len(df)

    # 1) Physiologically impossible record: age 5 with 1.80 m / 83.6 kg -> data-entry error.
    #    We drop rather than "correct" it, because any corrected value would be a guess.
    bad = (df["Age"] < 10) & (df["SRBH"] > 1.6)
    CLEANING_LOG.append(f"Dropped {int(bad.sum())} record(s) with Age < 10 and height > 1.6 m (data-entry error).")
    df = df[~bad]

    # 2) Ages 12 with 1.47-1.60 m and 34-43 kg are plausible juniors -> kept.
    CLEANING_LOG.append("Kept {} junior record(s) aged 12 (plausible anthropometrics).".format(int((df['Age'] == 12).sum())))

    # 3) Unit of target.
    CLEANING_LOG.append("RaceTime treated as minutes (Data Key label 'hrs' is incorrect).")

    # 4) HrsTot is coded 1-5, not a sum of hours (mean 2.95 vs mean sum of components 11.0).
    CLEANING_LOG.append("HrsTot kept as an ordinal code (1-5); meaning to be confirmed with the supervisor.")

    df = df.drop(columns=["Gender2"])
    CLEANING_LOG.append(f"Final sample size: {len(df)} (from {n0}).")
    return df.reset_index(drop=True)


def load_clean(save: bool = True) -> pd.DataFrame:
    df = clean(load_raw())
    if save:
        PROCESSED.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(PROCESSED, index=False)
    return df


if __name__ == "__main__":
    d = load_clean()
    print("\n".join(CLEANING_LOG))
    print(d.shape)
