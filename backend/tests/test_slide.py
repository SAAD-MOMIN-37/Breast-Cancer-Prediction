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


def test_no_verdict_for_photos(client):
    """A skin-toned picture, like a photo of the body, gets no diagnosis at all."""
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), (224, 172, 150)).save(buf, format="PNG")
    body = post(client, buf.getvalue(), "photo.png").json()
    assert body["looks_like_slide"] is False
    assert "diagnosis" not in body and "types" not in body
    assert "doctor" in body["message"]


def test_rejects_non_images(client):
    r = post(client, b"not an image at all", "notes.txt")
    assert r.status_code == 422 and "could not be read" in r.json()["detail"]


def test_damaged_and_unsupported_images_are_refused_cleanly(client):
    """A broken file or a format we do not list is a 422, never a server error."""
    for fmt in ("PPM", "GIF", "BMP"):
        buf = io.BytesIO()
        Image.new("RGB", (64, 64), (200, 120, 180)).save(buf, format=fmt)
        assert post(client, buf.getvalue(), "x.png").status_code == 422, fmt
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), (200, 120, 180)).save(buf, format="PNG")
    assert post(client, b"P6 64 x4 255\n" + b"0" * 99, "x.ppm").status_code == 422
    assert post(client, buf.getvalue()[:60], "cut.png").status_code == 422
