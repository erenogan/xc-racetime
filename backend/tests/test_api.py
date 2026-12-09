"""API tests (Section 7.2). Run from the project root:  python -m pytest backend/tests -q
Needs the trained models (python -m experiments.train_final)."""
from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)
EXAMPLE = {  # Fill example skier (medians of the training data)
    "age": 48, "height_m": 1.73, "weight_kg": 68, "gender": "male",
    "bmt_races_5y": 1, "bmt_races_10y": 1, "racing_years_10y": 7, "racing_years_total": 10,
    "weekly_hours_xc": 5, "weekly_hours_strength": 2, "weekly_hours_other": 2,
    "training_level": 3, "races_completed_season": 1, "races_planned_season": 4, "wave": None,
}


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_meta_has_all_fields():
    names = [f["name"] for f in client.get("/api/meta").json()["fields"]]
    assert len(names) == 15 and "wave" in names and "bmi" not in names


def test_predict_without_wave_uses_scenario_b():
    j = client.post("/api/predict", json=EXAMPLE).json()
    assert j["scenario"] == "B_without_wave"
    assert j["interval"]["lower"] < j["prediction_min"] < j["interval"]["upper"]
    assert j["interval"]["coverage"] == 0.9


def test_predict_with_wave_uses_scenario_a():
    j = client.post("/api/predict", json={**EXAMPLE, "wave": 4}).json()
    assert j["scenario"] == "A_with_wave"


def test_contributions_add_up_to_prediction():
    j = client.post("/api/predict", json=EXAMPLE).json()
    total = j["baseline_min"] + sum(e["contribution_min"] for e in j["explanation"])
    assert abs(total - j["prediction_min"]) < 0.5
    sizes = [abs(e["contribution_min"]) for e in j["explanation"]]
    assert sizes == sorted(sizes, reverse=True)


def test_out_of_range_is_rejected():
    r = client.post("/api/predict", json={**EXAMPLE, "age": 5})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"][-1] == "age"


def test_missing_field_is_rejected():
    bad = {k: v for k, v in EXAMPLE.items() if k != "weight_kg"}
    assert client.post("/api/predict", json=bad).status_code == 422


def test_bmt5_greater_than_bmt10_is_rejected():
    r = client.post("/api/predict", json={**EXAMPLE, "bmt_races_5y": 3, "bmt_races_10y": 1})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"][-1] == "bmt_races_10y"


def test_inconsistent_inputs_give_warning_not_error():
    r = client.post("/api/predict", json={**EXAMPLE, "races_completed_season": 6, "races_planned_season": 2})
    assert r.status_code == 200 and r.json()["warnings"]


def test_slower_wave_predicts_slower_time():
    fast = client.post("/api/predict", json={**EXAMPLE, "wave": 1}).json()["prediction_min"]
    slow = client.post("/api/predict", json={**EXAMPLE, "wave": 7}).json()["prediction_min"]
    assert slow > fast
