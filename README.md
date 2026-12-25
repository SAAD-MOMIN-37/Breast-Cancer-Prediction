<div align="center">

<a href="https://saad-cancer-prediction.pages.dev"><img src="docs/images/banner.svg" alt="HistoLens: drop in a biopsy slide, see where the model looks" width="100%"></a>

<p>
  <a href="https://saad-cancer-prediction.pages.dev"><b>Open the live app</b></a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/MODEL.md">Model card</a> ·
  <a href="docs/SAFETY.md">Safety</a> ·
  <a href="docs/API.md">API</a>
</p>

<p>
  <img alt="Binary accuracy on new patients" src="https://img.shields.io/badge/new--patient%20accuracy-94.9%25-B8336C?style=flat-square">
  <img alt="ROC AUC" src="https://img.shields.io/badge/ROC%20AUC-0.987-4F3D91?style=flat-square">
  <img alt="Runs in the browser" src="https://img.shields.io/badge/inference-in%20your%20browser-4F3D91?style=flat-square">
  <img alt="Model size" src="https://img.shields.io/badge/model-8%20MB-5E5675?style=flat-square">
  <img alt="Hosted on Cloudflare Pages" src="https://img.shields.io/badge/hosted%20on-Cloudflare%20Pages-5E5675?style=flat-square&logo=cloudflare&logoColor=white">
</p>

</div>

HistoLens reads a microscope image of breast biopsy tissue and tells you whether it looks **benign or malignant**,
which of **eight tumour types** it most resembles, and **which parts of the image drove that answer**. The neural
network runs inside your browser, so the image never leaves your device: there is no server, upload or API key.

> [!IMPORTANT]
> HistoLens is a portfolio and learning project, not a medical device. It cannot diagnose anyone and it cannot read
> ordinary photos of the body. If you notice a lump or any change, see a doctor.

<br>

<p align="center">
  <img src="docs/images/hero.png" alt="HistoLens home page with the eyepiece showing a ductal carcinoma sample and its heat map" width="100%">
</p>

## Contents

- [What you can do](#what-you-can-do)
- [How it works](#how-it-works)
- [Accuracy on patients it never saw](#accuracy-on-patients-it-never-saw)
- [Built to say no](#built-to-say-no)
- [Privacy and security](#privacy-and-security)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Credits and licence](#credits-and-licence)

## What you can do

<table>
<tr>
<td width="50%" valign="top">

### Read a slide
Drop, paste or pick an H&E stained image at 40× to 400×. In about half a second you get the verdict, how sure the
model is and the most likely tumour type.

</td>
<td width="50%" valign="top">

### See the evidence
A heat map shows where the network looked. Turn it on or off, set its strength, and point at any of the five
regions it read to see that region outlined on the slide with its own vote.

</td>
</tr>
<tr>
<td valign="top">

### Check the track record
The accuracy section plots every test patient as a dot, so you can see how the model did on people it never
trained on, where its mistakes go and how it copes with each magnification.

</td>
<td valign="top">

### Try it without a slide
Eight sample images, one per tumour type, all from patients kept out of training. The eyepiece on the home page
opens a full reading in one click.

</td>
</tr>
</table>

There is also a second tool at [`/measurements`](https://saad-cancer-prediction.pages.dev/measurements): enter the
30 nucleus measurements from a fine-needle aspirate report and a logistic regression, SVM and XGBoost ensemble
classifies them, also entirely in the browser.

<p align="center">
  <img src="docs/images/result.png" alt="A full reading: the slide with its heat map and an outlined region, the malignant verdict at 90%, and the five region votes" width="100%">
</p>

## How it works

```mermaid
flowchart LR
    A[Your image] --> B{Is it a<br>microscope slide?}
    B -- no --> X[No verdict.<br>See a doctor.]
    B -- yes --> C[Resize to 280 px<br>and cut 5 crops]
    C --> D[EfficientNet-B0<br>ONNX, WebAssembly]
    D --> E[Average the 5 answers]
    D --> F[Class activation maps]
    E --> G[Verdict, confidence,<br>tumour type]
    F --> H[Heat map and<br>region votes]
```

1. **Ask first.** Uploads start with one question: is this a microscope image or a photo of the body? Photos stop here.
2. **Check the image.** A colour test and a small detector trained on the network's own features reject anything that
   is not an H&E slide. Details in [docs/SAFETY.md](docs/SAFETY.md).
3. **Read five views.** The image is resized so its short side is 280 px, then the centre and four corners are cut out
   at 224 px. Each crop goes through the network.
4. **Combine.** The eight class probabilities are averaged. Benign and malignant are the sums of their four types.
5. **Explain.** The network's class activation maps for the top type are stitched back into place to make the heat map.

## Accuracy on patients it never saw

Everything below comes from **17 patients (1,863 images)** kept out of training and tuning. Images from one patient look
alike, so the split is by patient, not by image: mixing a patient across training and testing inflates scores.

| | Result |
|---|---|
| Benign vs malignant, per image | **94.9%** (balanced 95.5%) |
| Catches malignant images (sensitivity) | **94.1%** |
| Clears benign images (specificity) | **97.0%** |
| ROC AUC | **0.987** |
| Benign vs malignant, per patient | **17 of 17** |
| Exact tumour type, per image / per patient | 46.2% / 9 of 17 |

| Magnification | 40× | 100× | 200× | 400× |
|---|---|---|---|---|
| Benign vs malignant | 95.9% | 96.3% | 96.5% | 90.3% |
| Tumour type | 54.3% | 42.9% | 46.3% | 40.4% |

Naming the exact type is much harder than the benign/malignant call, and the report says so. With only 82 patients in
the dataset, 17 test patients is a small sample, so treat these figures as a guide. The full model card, training
recipe and limits are in [docs/MODEL.md](docs/MODEL.md).

<p align="center">
  <img src="docs/images/report.png" alt="Accuracy section in plain numbers: 94 of 100 cancer images flagged, 97 of 100 clear images cleared, 17 of 17 people right, and one dot per test person" width="80%">
</p>

## Built to say no

Most people who find a cancer checker online will try a photo of their own body. A model trained only on slides
would still answer, confidently and wrongly. HistoLens refuses instead, in three layers:

| Layer | What it does | Measured |
|---|---|---|
| Upload question | Asks what the picture is before running anything | photos of the body never reach the model |
| Colour check | Compares the image's colours with real H&E slides | catches skin, screenshots, plain photos |
| Feature detector | Logistic regression on the network's 1,280 features | blocks **97.4%** of unseen photo types, wrongly blocks **0%** of held-out slides |

If the detector cannot load, the app refuses every image rather than guess. A refused image gets no verdict, only a
plain message to see a doctor.

## Privacy and security

- **No upload.** Images are decoded and scored in the browser tab. Nothing is sent anywhere, and there is no analytics.
- **No secrets.** The site has no API keys, accounts or database. The repo contains no credentials.
- **Locked-down headers.** A strict Content-Security-Policy (no third-party scripts, `connect-src 'self'`), plus
  cross-origin isolation (COOP/COEP) so WebAssembly can use threads safely.
- **Hardened backend.** The optional API caps uploads at 25 MB and 40 megapixels, validates every field and never
  echoes internal errors.

See [SECURITY.md](SECURITY.md) to report a problem.

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (Cloudflare Pages, static)"]
        UI[React 18 + Vite UI] --> Q[Run queue]
        Q --> ORT[onnxruntime-web<br>WASM, threaded]
        ORT --> M[(model.onnx<br>8 MB fp16)]
        UI --> G[(guard.json + guard.bin)]
        UI --> R[(report.json<br>patients.json)]
    end
    subgraph Optional["Optional Python backend"]
        API[FastAPI] --> ORT2[onnxruntime]
        API --> SK[scikit-learn ensemble]
    end
    subgraph Training["Offline training"]
        DS[(BreakHis 7,909 images)] --> T[PyTorch + timm]
        T --> EX[ONNX export + fp16]
        EX --> M
        EX --> ORT2
    end
```

The production site is fully static. The FastAPI backend serves the same models for scripts and integrations and can
also serve the built site, so one process runs everything locally. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
for the data flow, the design decisions and their trade-offs.

## Tech stack

| Area | Tools |
|---|---|
| Model | PyTorch, timm EfficientNet-B0, ONNX, fp16 conversion |
| In-browser inference | onnxruntime-web (WebAssembly, multi-threaded when cross-origin isolated) |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v4 (utilities only), shadcn/ui on Radix, IBM Plex Sans |
| Backend | FastAPI, Pydantic v2, onnxruntime, scikit-learn, XGBoost, pytest |
| Hosting | Cloudflare Pages with custom security headers |

## Run it locally

**Frontend** (hot reload on http://localhost:3001):

```bash
cd frontend
npm install
npm run dev
```

**Backend** (API and docs on http://localhost:8001, also serves `frontend/dist` if you built it):

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

Open http://localhost:8001/docs for the interactive API. Run the tests with `pip install -r requirements-dev.txt && pytest`.

Retraining, exporting and deploying are covered step by step in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Project structure

```text
Breast-Cancer-Prediction/
├── frontend/                React site (deployed to Cloudflare Pages)
│   ├── public/model/        model.onnx, guard, report and per-patient results
│   ├── public/samples/      eight test-patient sample slides
│   └── src/
│       ├── components/      Analyser, HeroLens, SlideView, ReportCard, ui/ (shadcn)
│       ├── lib/slide.ts     preprocessing, guard, inference queue, heat maps
│       ├── model/           measurements ensemble reproduced in TypeScript
│       └── pages/           Measurements tool
├── backend/                 FastAPI service
│   ├── app/                 routes, schemas, slide and measurements models
│   ├── models/              trained artefacts
│   └── tests/               pytest suite
├── training/                train, export, guard and evaluation scripts
└── docs/                    architecture, model card, safety, design, API, development
```

## Documentation

| Document | What is inside |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | System design, request flow, inference pipeline, decisions and trade-offs |
| [Model card](docs/MODEL.md) | Dataset, patient-wise split, training recipe, full results, limitations |
| [Safety](docs/SAFETY.md) | How non-slide images are refused, how the guard was trained and tested |
| [Design](docs/DESIGN.md) | Design language: H&E palette, type, the eyepiece motif, components, accessibility |
| [API](docs/API.md) | Every endpoint with request and response examples |
| [Development](docs/DEVELOPMENT.md) | Local setup, retraining, exporting, testing, deploying |
| [Security](SECURITY.md) | Threat model and how to report an issue |

## Credits and licence

- **Slide images:** Spanhol, F., Oliveira, L. S., Petitjean, C. and Heutte, L., "A Dataset for Breast Cancer
  Histopathological Image Classification", *IEEE Transactions on Biomedical Engineering*, 2016.
  [BreakHis](https://web.inf.ufpr.br/vri/databases/breast-cancer-histopathological-database-breakhis/), licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The sample images in this repo are resized from it.
- **Measurements:** Wisconsin Diagnostic Breast Cancer dataset, UCI Machine Learning Repository.
- **Built by** [Saad Momin](https://github.com/SAAD-MOMIN-37).

The code has no licence file yet, so all rights are reserved by default. Dataset images keep their CC BY 4.0 licence.
