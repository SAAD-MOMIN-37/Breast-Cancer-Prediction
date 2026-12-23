import io
from pathlib import Path

from PIL import Image

FIX = Path(__file__).parent / "fixtures"


def post(client, data: bytes, name="slide.jpg", **params):
    return client.post("/api/slide/analyze", files={"image": (name, data, "image/jpeg")}, params=params)


def test_health_reports_slide_model(client):
    assert client.get("/health").json()["slide_model_loaded"] is True


def test_malignant_sample(client):
    body = post(client, (FIX / "ductal_carcinoma-40x.jpg").read_bytes()).json()
    assert body["diagnosis"] == "Malignant" and body["top_type"] == "ductal_carcinoma"
    assert abs(sum(t["prob"] for t in body["types"]) - 1) < 1e-3
    assert body["looks_like_slide"] and 0 <= body["regions_agreeing"] <= 5
    assert "heatmap_png" not in body


def test_benign_sample_with_heatmap(client):
    body = post(client, (FIX / "fibroadenoma-100x.jpg").read_bytes(), heatmap=True).json()
    assert body["diagnosis"] == "Benign"
    assert body["heatmap_png"].startswith("data:image/png;base64,")


def test_flags_non_slide_pictures(client):
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), (40, 140, 60)).save(buf, format="PNG")  # a flat green picture
    body = post(client, buf.getvalue(), "green.png").json()
    assert body["looks_like_slide"] is False


def test_rejects_non_images(client):
    r = post(client, b"not an image at all", "notes.txt")
    assert r.status_code == 422 and "could not be read" in r.json()["detail"]
