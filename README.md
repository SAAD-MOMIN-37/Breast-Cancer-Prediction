<div align="center">

<a href="https://saad-cancer-prediction.pages.dev"><img src="docs/images/banner.svg" alt="HistoLens: drop in a biopsy slide, see where the model looks" width="100%"></a>

<p>
  <a href="https://saad-cancer-prediction.pages.dev"><b>Open the live app</b></a> ·
  <a href="https://saad-cancer-prediction.pages.dev/film/HistoLens-launch.mp4">Watch the film</a> ·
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
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-5E5675?style=flat-square"></a>
</p>

</div>

HistoLens reads a microscope image of breast biopsy tissue and tells you whether it looks **benign or malignant**,
which of **eight tumour types** it most resembles, and **which parts of the image drove that answer**. The neural
network runs inside your browser, so the image never leaves your device: there is no server, upload or API key.

> [!IMPORTANT]
> HistoLens is a portfolio and learning project, not a medical device. It cannot diagnose anyone and it cannot read
> ordinary photos of the body. If you notice a lump or any change, see a doctor.

## The 23-second film

<p align="center">
  <a href="https://saad-cancer-prediction.pages.dev/film/HistoLens-launch.mp4">
    <img src="docs/images/film.gif" alt="HistoLens film, first 11 seconds: a biopsy slide under the eyepiece, the heat map showing where the model looks, five views of the same tissue each voting malignant, and the verdict: malignant, 90% sure, most likely ductal carcinoma" width="100%">
  </a>
  <br>
  <sub><a href="https://saad-cancer-prediction.pages.dev/film/HistoLens-launch.mp4"><b>Play the full film with sound</b></a>
  (23 s, 1080p, 60 fps) · <a href="docs/media/HistoLens-launch.mp4">download from this repo</a></sub>
</p>

Every number in the film is real. The heat map, the five region votes and the verdict are what the live model returns
for that test-patient slide, and "right 95 times in 100" is the benign-or-malignant accuracy on 1,863 images from 17
patients the model never trained on. The music and sound effects were synthesized for it.

## Contents

- [The 23-second film](#the-23-second-film)
- [What you can do](#what-you-can-do)
- [A tour of the app](#a-tour-of-the-app)
- [User workflow](#user-workflow)
- [How it works](#how-it-works)
- [Accuracy on patients it never saw](#accuracy-on-patients-it-never-saw)
- [Built to say no](#built-to-say-no)
- [Privacy and security](#privacy-and-security)
- [Architecture](#architecture)
- [Engineering highlights](#engineering-highlights)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [What is next](#what-is-next)
- [Credits and licence](#credits-and-licence)
- [Author](#author)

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

## A tour of the app

### 1. Pick a slide, or try a sample

<p align="center">
  <img src="docs/images/hero.png" alt="Home page: the headline, the eyepiece showing a ductal carcinoma sample with its heat map, the drop zone and eight sample slides" width="100%">
</p>

Drop, paste or choose an image, or click one of eight samples from patients the model never trained on. The eyepiece
on the right is a live reading: click **See the full reading** to open it.

### 2. Say what the picture is

<p align="center">
  <img src="docs/images/ask.png" alt="The question shown after an upload: What is this picture? with two answers, a microscope image of biopsy tissue or a photo of the body or skin" width="100%">
</p>

Every upload starts with one question, so a photo of the body never reaches the model. The page scrolls to the question
and puts the focus on it.

### 3. Read the result and the evidence

<p align="center">
  <img src="docs/images/result.png" alt="A full reading: the slide with its heat map, the malignant verdict at 90% with ductal carcinoma most likely, and the five region votes" width="100%">
</p>

The verdict, how sure the model is and the most likely tumour type, next to the slide with the heat map. Turn the heat
map on or off and set its strength. **Regions** shows the five squares the model read and how each one voted; point at
one to outline it on the slide. **Tumour types** lists all eight, and **This reading** explains the numbers.

### 4. Anything that is not a slide gets no answer

<p align="center">
  <img src="docs/images/refuse.png" alt="Refusal message: This is not a microscope slide, so there is no result, followed by advice to see a doctor about any change" width="55%">
</p>

Here a screenshot of a website was uploaded and labelled as a microscope image. The colour check and the feature
detector caught it, and the page gives advice instead of a verdict.

### 5. See how often it is right

<p align="center">
  <img src="docs/images/report.png" alt="Accuracy in plain numbers: 94 of every 100 cancer images flagged, 97 of every 100 clear images cleared, 17 of 17 people right" width="100%">
</p>

<table>
<tr>
<td width="50%" valign="top"><img src="docs/images/patients.png" alt="Every test person as a dot along a 0 to 100% line, all 17 on the correct side of the cut-off"><br><b>Every test person</b>: one dot per patient, placed by how likely the model thought their tissue was cancer.</td>
<td width="50%" valign="top"><img src="docs/images/mixups.png" alt="Grid of real tumour type against predicted type, out of 100 images each"><br><b>What it mixes up</b>: which tumour types it confuses, out of every 100 images.</td>
</tr>
<tr>
<td valign="top"><img src="docs/images/zoom.png" alt="Table of results at 40, 100, 200 and 400 times zoom"><br><b>At each zoom level</b>: it does about as well at 40× to 200× and a little worse at 400×.</td>
<td valign="top"><img src="docs/images/method.png" alt="How it works: three steps, learned from 7,909 lab images, reads your image in five pieces, shows what it looked at"><br><b>How it works</b>: the method in three plain steps.</td>
</tr>
</table>

### 6. The measurements tool

<p align="center">
  <img src="docs/images/measurements.png" alt="Measurements page: a field of 48 real biopsies drawn as nuclei, coloured benign or malignant, and the start of the classifier" width="100%">
</p>

For fine-needle aspirate reports that list 30 nucleus measurements instead of an image. Pick one of 48 real biopsies or
type your own values, and three models vote, all in the browser.

### 7. On a phone

<p align="center">
  <img src="docs/images/mobile.png" alt="HistoLens on a 390 px wide phone screen" width="300">
  &nbsp;&nbsp;
  <img src="docs/images/footer.png" alt="The site footer with links to use it, understand it and the project" width="60%">
</p>

## User workflow

```mermaid
flowchart TD
    A[Open HistoLens] --> B{Have a slide image?}
    B -- no --> S[Click a sample slide]
    B -- yes --> U[Drop, paste or choose it]
    U --> Q{What is this picture?}
    Q -- photo of the body --> D[No result.<br>Advice to see a doctor]
    Q -- microscope image --> G{Colour check and<br>feature detector}
    G -- not a slide --> D
    G -- slide --> M[Model reads 5 crops<br>in the browser]
    S --> M
    M --> R[Verdict, confidence,<br>tumour type]
    M --> H[Heat map and<br>region votes]
    R --> T[Check the track record<br>in the accuracy section]
```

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

## Engineering highlights

- **Patient-wise split.** Train, validation and test sets never share a patient. Splitting by image instead lets near
  copies of the same tissue leak into the test set and inflates scores; this way the numbers reflect a new patient.
- **Five-crop reading.** Centre and four corners at 224 px from a 280 px resize, averaged. It is more stable than one
  crop and gives the region votes for free.
- **Explanations without a second model.** The heat map is built from the network's own class activation maps for the
  top type, stitched back from the five crops.
- **Fail closed.** If the slide detector cannot load, every image is refused rather than guessed.
- **Everything in the browser.** An 8 MB fp16 ONNX model on onnxruntime-web (threaded WebAssembly under COOP/COEP),
  queued so a second image waits for the first. The measurements ensemble is reimplemented in TypeScript and matches
  the Python models to seven decimal places.
- **One source of numbers.** The accuracy section reads `report.json` and `patients.json` written by the evaluation
  script, so the page cannot drift from the model card.
- **Secret scanning.** gitleaks runs before every commit and push and on every GitHub push, with a rule for short keys.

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
HistoLens/
├── frontend/                React site (deployed to Cloudflare Pages)
│   ├── public/model/        model.onnx, guard, report and per-patient results
│   ├── public/samples/      eight test-patient sample slides
│   ├── public/film/         the launch film, served by the site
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
    ├── images/              README screenshots and the film preview
    └── media/               the launch film (MP4)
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

## What is next

- More patients: 82 is small. Adding an external dataset would test whether it holds up on slides from other labs.
- Stain normalisation, so slides stained a little differently are read the same way.
- Whole-slide support: tile a large scanned slide and map the verdict across it.

## Credits and licence

- **Slide images:** Spanhol, F., Oliveira, L. S., Petitjean, C. and Heutte, L., "A Dataset for Breast Cancer
  Histopathological Image Classification", *IEEE Transactions on Biomedical Engineering*, 2016.
  [BreakHis](https://web.inf.ufpr.br/vri/databases/breast-cancer-histopathological-database-breakhis/), licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The sample images in this repo are resized from it.
- **Measurements:** Wisconsin Diagnostic Breast Cancer dataset, UCI Machine Learning Repository.
- **Film:** rendered frame by frame in Python from the real model's outputs and a capture of the live site. Slide
  images from BreakHis (CC BY 4.0, resized); typeface IBM Plex Sans (SIL Open Font License); music and sound effects
  original.
- **Built by** [Saad Momin](https://github.com/SAAD-MOMIN-37).

The code is released under the [MIT licence](LICENSE). The slide images are not covered by it: they keep their
CC BY 4.0 licence and need the BreakHis credit above wherever they are reused.

## Author

**Saad Momin**, B.E. Computer Science (AI and ML). [GitHub](https://github.com/SAAD-MOMIN-37)
