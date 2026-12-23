# HistoLens: breast cancer prediction

**Live:** https://saad-cancer-prediction.pages.dev

Two tools in one site:

1. **Slide images** (home page). Upload an H&E stained breast biopsy image. An EfficientNet-B0 network fine-tuned on the
   BreakHis dataset (7,909 images, 82 patients) says benign or malignant, ranks eight tumour types and highlights the
   regions that drove its answer. It runs in the browser with onnxruntime-web, so images never leave the device.
2. **Measurements** (`/measurements`). Enter the 30 nucleus measurements from a fine-needle aspiration report. A
   soft-voting ensemble (logistic regression, RBF SVM, XGBoost) trained on the Wisconsin Diagnostic dataset votes.

> A portfolio and learning project. It is not a medical device and cannot diagnose anyone.

## Results on held-out patients

Measured on 17 patients (1,863 images) kept out of training entirely. The split is by patient, because images from one
person look alike and mixing them across train and test inflates scores.

| | Result |
|---|---|
| Benign or malignant, per image | 94.9% (ROC AUC 0.987) |
| Malignant images caught (sensitivity) | 94.1% |
| Benign images cleared (specificity) | 97.0% |
| Benign or malignant, per patient | 17 of 17 |
| Exact tumour type, per image | 46.2% |

Telling similar types apart (fibroadenoma from tubular adenoma, ductal from lobular carcinoma) is the weak spot: some
types have only one or two training patients.

## Architecture

```
BreakHis images ─► training/train.py (patient-wise split, EfficientNet-B0, PyTorch + CUDA)
                 ─► training/export.py ─► model.onnx (fp16, 8 MB, outputs probabilities + class activation maps)
                                             │
                 ┌───────────────────────────┴──────────────────────────┐
                 ▼                                                      ▼
   frontend/ (React + Vite, Cloudflare Pages)               backend/ (FastAPI)
   onnxruntime-web runs the model in the browser            POST /api/slide/analyze  (same ONNX model)
   five crops, averaged; heat map from the CAMs             POST /api/cancer/predict (30 measurements)
```

## Run locally

```bash
# Backend: API on http://localhost:8000, also serves the built site
cd backend
python -m venv .venv && . .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
pytest -q
python run.py

# Frontend with hot reload on http://localhost:3001
cd frontend
npm install
npm run dev
```

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | | model status |
| POST | `/api/slide/analyze?heatmap=true` | multipart `image` (PNG, JPEG, WebP, TIFF, up to 25 MB) | verdict, 8 type probabilities, crops agreeing, stain check, optional heat map PNG |
| POST | `/api/cancer/predict` | JSON with the 30 measurements | verdict, probabilities, each model's vote |
| GET | `/api/cancer/model` | | feature names and models |

## Retraining the image model

Training scripts live in `training/` of the companion folder (not in this repo, because the dataset is 4 GB):

```bash
python train.py --root data/BreaKHis_v1 --out run --epochs 18      # about 15 minutes on an RTX 3050
python export.py --run run                                        # writes run/model.onnx
python stain_threshold.py run                                     # threshold for the "not a slide" warning
```

Copy `model.onnx`, `colour_stats.json`, `preprocess.json` and `report.json` to `frontend/public/model/`, and the first
three to `backend/models/slide/`.

## Credits

Image dataset: Spanhol, F., Oliveira, L. S., Petitjean, C. and Heutte, L., "A Dataset for Breast Cancer
Histopathological Image Classification", IEEE Transactions on Biomedical Engineering, 2016. Licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Measurements: Wisconsin Diagnostic Breast Cancer dataset,
UCI Machine Learning Repository.

Built by [Saad Momin](https://github.com/SAAD-MOMIN-37).
