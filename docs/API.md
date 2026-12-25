# API reference

[Back to README](../README.md) · [Architecture](ARCHITECTURE.md) · [Model card](MODEL.md) · [Safety](SAFETY.md) · [Design](DESIGN.md) · [Development](DEVELOPMENT.md)

The live website does not need this API: it runs the models in the browser. The FastAPI service exposes the same models
for scripts, notebooks and integrations. Start it with `python run.py` in `backend/` and open
**http://localhost:8001/docs** for interactive docs.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Is the service up, and which models loaded |
| POST | `/api/slide/analyze` | Read a slide image |
| POST | `/api/cancer/predict` | Classify 30 nucleus measurements |
| GET | `/api/cancer/model` | Feature names and models behind `/predict` |

All responses are JSON. Errors use FastAPI's shape: `{"detail": "..."}` with a message that says what to fix.

## GET /health

```json
{ "status": "ok", "model_loaded": true, "slide_model_loaded": true }
```

## POST /api/slide/analyze

Multipart form upload.

| Field | Where | Type | Notes |
|---|---|---|---|
| `image` | form | file | PNG, JPEG, WebP or TIFF. At most 25 MB and 40 megapixels |
| `heatmap` | query | bool | Default `false`. When `true`, adds `heatmap_png`, a base64 greyscale PNG of where the model looked |

```bash
curl -F "image=@frontend/public/samples/ductal_carcinoma-40x.jpg" http://localhost:8001/api/slide/analyze
```

**A slide** (types shortened to two of eight):

```json
{
  "looks_like_slide": true,
  "stain_score": 0.619,
  "guard_score": 0.0002,
  "diagnosis": "Malignant",
  "prob_malignant": 0.913,
  "confidence": 0.913,
  "top_type": "ductal_carcinoma",
  "types": [
    { "key": "adenosis", "name": "Adenosis", "malignant": false, "prob": 0.042 },
    { "key": "fibroadenoma", "name": "Fibroadenoma", "malignant": false, "prob": 0.008 }
  ],
  "regions_agreeing": 5
}
```

**Not a slide.** No verdict fields are returned at all:

```json
{
  "looks_like_slide": false,
  "stain_score": 1.605,
  "guard_score": 0.9998,
  "message": "This is not a microscope image of biopsy tissue, so no result is given. A photo cannot show whether there is cancer. If you have noticed a lump or a change, see a doctor."
}
```

| Field | Meaning |
|---|---|
| `looks_like_slide` | `false` means the colour check or the detector refused the image. See [SAFETY.md](SAFETY.md) |
| `stain_score` | Colour distance from training slides. Refused above 2.97 |
| `guard_score` | Detector's probability that the image is not a slide. Refused above 0.5 |
| `diagnosis` | `Benign` or `Malignant` |
| `prob_malignant` | Sum of the four malignant types, averaged over five crops |
| `confidence` | Probability of the given diagnosis |
| `top_type` | Most likely of the eight types |
| `types` | All eight types with probabilities |
| `regions_agreeing` | How many of the five crops agree with the verdict |

| Status | When |
|---|---|
| 413 | File over 25 MB |
| 422 | Not an image, or too many pixels |
| 503 | Slide model files not installed |

## POST /api/cancer/predict

JSON body with exactly the 30 Wisconsin features, each a number from 0 to 10,000. Unknown or missing fields are rejected.
`GET /api/cancer/model` lists the names: `radius_mean`, `texture_mean`, ... `fractal_dimension_worst`.

```bash
curl -X POST http://localhost:8001/api/cancer/predict \
  -H "Content-Type: application/json" \
  -d '{"radius_mean": 12.98, "texture_mean": 19.35, "perimeter_mean": 84.52, "area_mean": 514.0, "...": "26 more"}'
```

```json
{
  "diagnosis": "Benign",
  "confidence": 0.961,
  "prob_benign": 0.961,
  "prob_malignant": 0.039,
  "models": [
    { "key": "lr", "name": "Logistic regression", "prob_malignant": 0.099 },
    { "key": "svm", "name": "Support vector machine", "prob_malignant": 0.017 },
    { "key": "xgb", "name": "XGBoost", "prob_malignant": 0.0001 }
  ]
}
```

`prob_malignant` is the average of the three models' votes (soft voting).

## GET /api/cancer/model

```json
{
  "features": ["radius_mean", "texture_mean", "..."],
  "models": ["Logistic regression", "Support vector machine", "XGBoost"],
  "note": "Soft-voting ensemble trained on the Wisconsin Diagnostic Breast Cancer dataset. For learning only, not for diagnosis."
}
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` | Bind address |
| `PORT` | `8001` | Port |
| `RELOAD` | unset | `1` turns on auto-reload |
| `MODELS_DIR` | `backend/models` | Where the trained files are |
| `FRONTEND_DIST` | `frontend/dist` | Built site to serve at `/`, if present |
| `ALLOWED_ORIGINS` | `http://localhost:3001,http://127.0.0.1:3001` | CORS origins, comma separated |
