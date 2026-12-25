# Safety: refusing images that are not slides

[Back to README](../README.md) · [Architecture](ARCHITECTURE.md) · [Model card](MODEL.md) · [Design](DESIGN.md) · [API](API.md) · [Development](DEVELOPMENT.md)

## The problem

Breast cancer cannot be detected from an ordinary photo of the body. Only a lab can read biopsy tissue under a
microscope. But people who find a "breast cancer checker" will upload selfies, skin photos and screenshots, and a
classifier trained only on slides will still return a confident verdict for them. That is worse than useless: a false
"benign" could delay a doctor's visit.

HistoLens therefore treats **"this is not a slide"** as a first-class answer, with three independent layers.

```mermaid
flowchart LR
    U[Upload] --> Q{Upload question}
    Q -- "Photo of the body" --> N1[Stop: see a doctor]
    Q -- "Microscope image" --> C{Colour check}
    C -- fails --> N2[Stop: not a slide]
    C -- passes --> G{Feature detector}
    G -- fails or missing --> N2
    G -- passes --> V[Verdict]
```

## Layer 1: the upload question

Before anything runs, the app asks what the picture is: a microscope image, or a photo of the body or skin. Choosing
the photo option ends there with a short, doctor-first message. The hero copy also says plainly that the tool does not
read photos of the body.

## Layer 2: colour check

H&E slides have a narrow colour signature: pink and purple, often with white background. Six statistics are measured
over the image (mean red, green and blue, saturation, share of near-white pixels, and red minus green) and compared with
the training slides as a z-score distance.

- **Threshold:** the 99.5th percentile of training slides, plus 15% margin (2.97).
- **Catches:** most skin photos, screenshots and everyday scenes.

## Layer 3: feature detector

Some photos have slide-like colours. The network's own 1,280-dimensional pooled features separate "tissue under a
microscope" from "everything else" much better than colours do, so a logistic regression is trained on them.

| Setting | Value |
|---|---|
| Positives | H&E slides from training patients |
| Negatives | 23 everyday sample photos (from scikit-image and scikit-learn), each varied 40 ways: crops, rotations, colour shifts and skin-tone tints. Plus 200 synthetic skin textures |
| Model | Logistic regression, C = 0.05, balanced class weights, standardised features |
| Decision | Refuse when P(not a slide) > 0.5 |

### How it was tested

- **Unseen photo types:** each source photo (and each group of synthetic skin) was held out in turn and the detector
  retrained without it. **97.4%** of held-out photo variants were refused.
- **Real slides:** slides from validation and test patients, never used to fit the detector. **0%** were wrongly refused.
- **Weakest cases:** a grass photo (refused 50% of the time on its own) and an immunohistochemistry stain (65%). Both
  are caught more often in practice because the colour check runs first.

### Failing closed

If `guard.json` or `guard.bin` cannot be loaded, `looksLikeSlide` is false for every image. The app never falls back
to answering without the detector.

## What a refusal looks like

No verdict, no percentages, no heat map. Only a message that the image does not look like a microscope slide, that the
tool cannot check photos for cancer, and that anyone who notices a lump or change should see a doctor.

The Python API behaves the same: `looks_like_slide: false`, a `message`, and no `diagnosis` field. A test
(`test_no_verdict_for_photos`) checks this.

## Known gaps

- A determined user can find an image that passes. The layers stop accidents, not adversaries.
- Slides with other stains (for example immunohistochemistry) are sometimes accepted and will be read poorly.
- The detector learned from a limited set of negatives; new kinds of image may get through more often than measured.
