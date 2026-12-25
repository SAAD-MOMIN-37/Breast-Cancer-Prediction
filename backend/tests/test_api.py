from conftest import BENIGN_331, MALIGNANT_239, payload


def test_health(client):
    body = client.get("/health").json()
    assert body["status"] == "ok" and body["model_loaded"] is True


def test_benign_case(client):
    r = client.post("/api/cancer/predict", json=payload(BENIGN_331))
    assert r.status_code == 200
    body = r.json()
    assert body["diagnosis"] == "Benign"
    assert abs(body["prob_benign"] + body["prob_malignant"] - 1) < 1e-9
    assert [m["key"] for m in body["models"]] == ["lr", "svm", "xgb"]


def test_malignant_case_matches_vote_average(client):
    body = client.post("/api/cancer/predict", json=payload(MALIGNANT_239)).json()
    assert body["diagnosis"] == "Malignant"
    mean = sum(m["prob_malignant"] for m in body["models"]) / 3
    assert abs(mean - body["prob_malignant"]) < 1e-6


def test_zero_concavity_is_valid(client):
    values = BENIGN_331.copy()
    values[6] = values[7] = 0.0  # concavity_mean, concave_points_mean
    assert client.post("/api/cancer/predict", json=payload(values)).status_code == 200


def test_rejects_negative_missing_and_unknown(client):
    bad = payload(BENIGN_331) | {"radius_mean": -1}
    assert client.post("/api/cancer/predict", json=bad).status_code == 422
    missing = payload(BENIGN_331)
    missing.pop("area_worst")
    assert client.post("/api/cancer/predict", json=missing).status_code == 422
    extra = payload(BENIGN_331) | {"age": 40}
    assert client.post("/api/cancer/predict", json=extra).status_code == 422


def test_model_info(client):
    info = client.get("/api/cancer/model").json()
    assert len(info["features"]) == 30 and info["features"][0] == "radius_mean"
