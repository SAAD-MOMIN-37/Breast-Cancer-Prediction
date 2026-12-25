# Development

[Back to README](../README.md) · [Architecture](ARCHITECTURE.md) · [Model card](MODEL.md) · [Safety](SAFETY.md) · [Design](DESIGN.md) · [API](API.md)

## Requirements

| Tool | Version |
|---|---|
| Node.js | 20 or newer |
| Python | 3.11 or newer |
| GPU (training only) | Any CUDA GPU with 4 GB or more. Training on CPU works but is slow |

## Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:3001
npm run build      # type-checks, then writes dist/
```

Key files:

| File | Purpose |
|---|---|
| `src/lib/slide.ts` | Loads the model and guard, preprocessing, five crops, inference queue, heat map |
| `src/components/Analyser.tsx` | Upload flow: question, analysis, results, refusals |
| `src/components/SlideView.tsx` | Slide with heat map, controls and region votes |
| `src/components/ReportCard.tsx` | Accuracy section and patient dot plot |
| `src/components/ui/` | shadcn/ui components |
| `src/model/ensemble.ts` | Measurements ensemble in TypeScript |
| `public/_headers` | Security headers for Cloudflare Pages |

Adding a shadcn component: the CLI may be blocked by install-script policies, so components here were added from the
registry JSON (`https://ui.shadcn.com/r/styles/new-york-v4/<name>.json`) into `src/components/ui/`, with imports
pointed at `@/lib/utils`.

## Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
pytest                            # 11 tests
python run.py                     # http://localhost:8001, docs at /docs
```

## Retrain the model

1. **Get the data.** Download BreakHis v1 from the
   [dataset page](https://web.inf.ufpr.br/vri/databases/breast-cancer-histopathological-database-breakhis/)
   and extract it so you have `data/BreaKHis_v1/histology_slides/breast/...`. The archive is about 4.3 GB.
2. **Set up Python.**
   ```bash
   cd training
   python -m venv .venv && .venv/Scripts/activate
   pip install -r requirements.txt   # install the CUDA build of torch first for GPU training
   ```
3. **Train.** Writes `run/model.pt`, `run/split.json` and `run/report.json`.
   ```bash
   python train.py --root ../data/BreaKHis_v1 --out run
   ```
4. **Export to ONNX.** Writes `model.onnx` (fp16) with the `probs`, `cam` and `feat` outputs.
   ```bash
   python export.py --run run
   ```
5. **Colour threshold and guard.**
   ```bash
   python stain_threshold.py run
   python guard.py --model run --data ../data/BreaKHis_v1
   ```
6. **Per-patient results** for the accuracy plot.
   ```bash
   python patients.py run
   ```
7. **Copy the outputs** into `frontend/public/model/` (model, guard, colour stats, preprocess, report, patients) and
   `backend/models/slide/` (model, guard, colour stats, preprocess).

Check each script's `--help` for its exact arguments.

## Deploy

The site is a static build on Cloudflare Pages.

```bash
cd frontend
npm run build
npx wrangler pages deploy dist --project-name saad-cancer-prediction --branch preview   # preview URL
npx wrangler pages deploy dist --project-name saad-cancer-prediction --branch main      # production
```

`wrangler login` opens the browser once to sign in. No secrets are needed: the site has no keys.

## Before you open a pull request

- `npm run build` passes (it type-checks).
- `pytest` passes.
- Check the page at phone width (375 px) and with the keyboard only.
- Never commit `.env` files, keys or the raw dataset.
