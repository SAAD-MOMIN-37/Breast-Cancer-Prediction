# Architecture

[Back to README](../README.md) · [Model card](MODEL.md) · [Safety](SAFETY.md) · [Design](DESIGN.md) · [API](API.md) · [Development](DEVELOPMENT.md)

HistoLens has three parts that share one set of trained files:

| Part | Runs where | Job |
|---|---|---|
| **Web app** | The visitor's browser, served as static files by Cloudflare Pages | The product. Reads slides and measurements with no server |
| **API** | Any machine with Python (optional) | The same models over HTTP, for scripts, tests and local use |
| **Training** | A GPU workstation, offline | Trains the network and the guard, exports everything the other two load |

## System overview

```mermaid
flowchart TB
    subgraph Edge["Cloudflare Pages (static hosting + security headers)"]
        HTML[index.html + JS bundle]
        Assets[(model/ · samples/ · fonts)]
    end

    subgraph Tab["Visitor's browser tab"]
        UI[React UI<br>Analyser · SlideView · ReportCard · Measurements]
        Slide[lib/slide.ts<br>decode · guard · crops · heat map]
        Queue[Run queue<br>one inference at a time]
        ORT[onnxruntime-web<br>WebAssembly, SIMD, threads]
        Ens[model/ensemble.ts<br>LR · SVM · XGBoost in TS]
        UI --> Slide --> Queue --> ORT
        UI --> Ens
    end

    HTML --> UI
    Assets -- model.onnx, guard, report --> Slide

    subgraph Py["Optional FastAPI service"]
        R1[POST /api/slide/analyze]
        R2[POST /api/cancer/predict]
        S1[slide.py + onnxruntime]
        S2[model.py + scikit-learn]
        R1 --> S1
        R2 --> S2
    end

    subgraph Train["Offline training (training/)"]
        D[(BreakHis 7,909 images)] --> TR[train.py<br>PyTorch + timm]
        TR --> EX[export.py<br>ONNX + fp16]
        EX --> GD[guard.py<br>feature detector]
        GD --> PT[patients.py<br>per-patient report]
    end

    EX -- model.onnx --> Assets
    EX -- model.onnx --> S1
    GD -- guard.json, guard.bin --> Assets
    PT -- report.json, patients.json --> Assets
```

## What happens when someone analyses a slide

```mermaid
sequenceDiagram
    actor U as Visitor
    participant A as Analyser (React)
    participant S as lib/slide.ts
    participant O as onnxruntime-web
    U->>A: Drops, pastes or picks an image
    A->>U: "What is this picture?"
    alt Photo of the body or skin
        A-->>U: No verdict. See a doctor.
    else Microscope image
        A->>S: analyse(file)
        S->>S: Decode, resize short side to 280 px
        S->>S: Colour check (6 colour statistics vs training slides)
        S->>S: Cut 5 crops of 224 px (centre + corners)
        S->>O: Run batch of 5 (queued)
        O-->>S: probs (5×8), cam (5×8×7×7), feat (5×1280)
        S->>S: Guard score on mean features
        alt Fails colour check or guard
            S-->>A: looksLikeSlide = false
            A-->>U: Not a slide. No verdict.
        else Passes
            S->>S: Average probs, stitch CAMs into heat map
            S-->>A: Verdict, types, regions, heat map
            A-->>U: Reading with evidence
        end
    end
```

Typical timings on a mid-range laptop: model download 2 to 4 s on first visit (8 MB, then cached for a day), one
analysis 0.2 to 0.5 s.

## Key decisions

### Run the model in the browser, not on a server
- **Privacy by construction.** Medical images never leave the device, so there is nothing to secure in transit or at rest.
- **No running costs or keys.** Static hosting is free and has nothing to leak.
- **Trade-off:** an 8 MB download on the first visit and slower inference on old phones. Converting the weights to
  fp16 halved the download with no measurable change in accuracy.

### Split by patient, not by image
BreakHis has many images per patient. A random image split puts near-copies of the same tissue in training and testing
and reports accuracy that will not hold for a new person. All splits here are by patient (seed 37). See [MODEL.md](MODEL.md).

### Five crops instead of one
Slides are wider than the 224 px input. Reading the centre and four corners and averaging covers most of the image,
steadies the answer, and gives the region votes shown in the UI for free.

### Refuse rather than guess
A classifier always answers. The guard layers in [SAFETY.md](SAFETY.md) make "not a slide" an explicit outcome, and the
app fails closed: if the guard file is missing, every image is refused.

### One inference at a time
WebAssembly sessions are not re-entrant. A small promise queue in `lib/slide.ts` serialises runs, so clicking samples
quickly or opening the hero while a reading runs cannot corrupt a result.

### Cross-origin isolation for speed
COOP and COEP headers make the page `crossOriginIsolated`, which lets onnxruntime-web use `SharedArrayBuffer` and
multiple threads. Without them it falls back to one thread and still works.

### Tailwind utilities without its reset
The site's own stylesheet came first. Tailwind v4 is imported as theme and utilities layers only (no preflight), and
shadcn/ui components are scoped with a small reset on `[data-slot]`, so the components fit in without restyling the page.

## Files the web app loads

| File | Size | Purpose |
|---|---|---|
| `model/model.onnx` | 8 MB | EfficientNet-B0, fp16, outputs `probs`, `cam`, `feat` |
| `model/guard.json` + `guard.bin` | 15 KB | Detector weights: mean, scale and coefficients for 1,280 features |
| `model/colour_stats.json` | < 1 KB | Colour statistics of training slides and the refusal threshold |
| `model/preprocess.json` | < 1 KB | Input size, crop size, normalisation |
| `model/report.json` | small | Test metrics, confusion matrices, results by magnification |
| `model/patients.json` | small | One row per test patient for the dot plot |
| `samples/*.jpg` | ~1 MB total | Eight test-patient slides |

## Security headers

Set in `frontend/public/_headers`:

| Header | Value (summary) | Why |
|---|---|---|
| Content-Security-Policy | `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `connect-src 'self' blob: data:`, `frame-ancestors 'none'` | No third-party code, no outbound calls, no framing |
| Cross-Origin-Opener-Policy | `same-origin` | Needed for threads |
| Cross-Origin-Embedder-Policy | `require-corp` | Needed for threads |
| Permissions-Policy | camera, microphone and location off | Nothing needs them |
| Referrer-Policy, X-Content-Type-Options | strict | Standard hardening |
