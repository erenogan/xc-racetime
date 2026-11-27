# Predicting the Race Time of Cross-Country Skiers with a Hybrid ML Model

CENG499 Graduation Project, Hasan Kalyoncu University, Department of Computer Engineering
Team: Eren Oğan, Enes Güzel, Hamza Karayiğit. Supervisor: Dr. Shahaboddin Daneshvar

Predicts the finishing time (minutes) of a skier in the 32-km 2013 Boulder Mountain Tour from self-reported survey data, using baseline ML models, a hybrid model, and a web application.

## Repository layout

```
data/
  raw/              bmt2013_survey.xlsx  (not in git; get it from the team)
  processed/        cleaned data written by src/data.py
src/
  data.py           loading and cleaning; every decision is logged in CLEANING_LOG
  models.py         baseline models (GRNN, SVR, MLP, Decision Tree, Ridge, RF, GBM) and their grids
  protocol.py       repeated nested cross-validation (outer 10, inner 5, 3 repeats)
  stats.py          corrected resampled t-test (Nadeau & Bengio, 2003)
experiments/
  run_baselines.py  runs all baselines for scenarios A (with wave) and B (without wave)
  summarize.py      summary table with significance tests -> results/summary_table.csv
notebooks/
  01_eda.ipynb      exploratory data analysis; figures -> results/figures/
results/            all numbers and figures used in the report come from here
backend/            FastAPI service (to be added)
frontend/           React app (to be added, Hamza)
```

Rule: notebooks only read and visualise. Models are trained by the scripts in `experiments/`, so every number in the report can be reproduced by running a script from start to finish.

## Setup (Windows, VS Code)

```powershell
cd xc-racetime
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```
Put the dataset at `data/raw/bmt2013_survey.xlsx`.

On macOS/Linux use `source .venv/bin/activate` instead.

## Run

```powershell
python -m src.data                    # cleaning check, prints the cleaning log
python -m experiments.run_baselines   # all baselines (several minutes; resumes if interrupted)
python -m experiments.summarize       # results table + significance tests
```
Open `notebooks/01_eda.ipynb` in VS Code and select the `.venv` kernel.

## Key decisions

| Topic | Decision |
|---|---|
| Problem | Regression; target = RaceTime in minutes |
| Cleaning | Drop 1 record (age 5, 1.80 m, 83 kg); keep two 12-year-olds; HrsTot kept as ordinal code 1–5 |
| Scenarios | A: with starting wave; B: without starting wave |
| Evaluation | Repeated nested CV: outer 10-fold, inner 5-fold grid search, 3 repeats, fixed seeds, identical splits for all models |
| Metrics | RMSE (primary), MAE, R² |
| Significance | Corrected resampled t-test; Wilcoxon as secondary check |
| Open questions | Meaning of YRS10 = 11 and YRS10 > YRSALL; meaning of HrsTot codes |
