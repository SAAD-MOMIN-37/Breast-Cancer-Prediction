# Design

[Back to README](../README.md) · [Architecture](ARCHITECTURE.md) · [Model card](MODEL.md) · [Safety](SAFETY.md) · [API](API.md) · [Development](DEVELOPMENT.md)

## The idea

Every colour and shape comes from the thing the product reads: an H&E stained slide under a microscope. Hematoxylin
stains nuclei violet; eosin stains the rest of the tissue pink. HistoLens uses those two dyes as its whole palette and
gives them meaning: **violet means benign, magenta means malignant**, everywhere from the verdict to the dots in the
accuracy plot.

The one bold element is the **eyepiece**: a round lens on the home page showing a real test-patient slide, with the
model's heat map fading in. It is the product working, not an illustration of it. Everything around it stays quiet.

<p align="center"><img src="images/hero.png" alt="Home page with the eyepiece" width="90%"></p>

## Colour

| Token | Hex | Use |
|---|---|---|
| `--slide` | `#F6F5FA` | Page background, the glass of a slide |
| `--ink` | `#24183F` | Headings and body text |
| `--muted` | `#5E5674` | Secondary text |
| `--rule` | `#DAD5E5` | Lines and borders |
| `--hema` | `#4F3D91` | Benign, links, primary actions, focus rings |
| `--hema-soft` | `#E4DEF4` | Benign fills |
| `--eosin` | `#B8336C` | Malignant, the active tab and nav marker |
| `--eosin-soft` | `#F6DCE7` | Malignant fills |

Text colours meet WCAG AA contrast on `--slide`. Benign and malignant are never told apart by colour alone: every one
carries a word or a position (left or right of the 50% line).

## Type

**IBM Plex Sans** at 400, 600 and 700, self-hosted. It reads as clinical and engineered without being cold, and its
zero has no slash, which keeps percentages calm. Tables use tabular figures so numbers line up.

| Role | Size | Weight |
|---|---|---|
| Hero headline | clamp to about 64 px | 700, tight tracking |
| Verdict word | about 88 px | 700, in the verdict's colour |
| Section headings | 24 to 30 px | 700 |
| Body | 17 px, line height 1.55 | 400 |
| Captions and fine print | 13 to 14 px | 400 |

Headings are sentence case. There are no all-caps labels.

## Layout

- One 1,180 px column with 32 px gutters (18 px on phones).
- Home page order follows the visitor's questions: **What is it?** (hero and eyepiece) → **Try it** (drop zone and
  samples) → **Can I trust it?** (accuracy) → **How was it built?** (method).
- A sticky, translucent header links to each section and underlines the one in view. The footer repeats the
  navigation and links to the code, docs and dataset.

## Components

Built on **shadcn/ui** (Radix primitives), restyled with the tokens above:

| Component | Where |
|---|---|
| Tabs (line variant) | Reading details (Regions, Tumour types, This reading) and the accuracy report |
| Switch + Slider | Show the heat map and set its strength |
| Tooltip | Details for each patient dot in the accuracy plot |
| Progress | First-visit model download |

Custom pieces: the eyepiece (`HeroLens`), the slide view with region outlines (`SlideView`), the patient dot plot
(`ReportCard`), and the drop zone.

## Motion

- The heat map fades into the eyepiece once, on load.
- Region outlines and tab underlines move in response to the visitor's own pointer or keyboard.
- In-page links scroll smoothly.
- With `prefers-reduced-motion`, scrolling jumps and the transitions are switched off.

## Accessibility

- Skip link to the main content.
- Every control is reachable and visibly focused by keyboard, including patient dots and region buttons.
- Patient dots and regions have text labels for screen readers.
- No horizontal scrolling down to 320 px wide. Tab rows scroll sideways on their own when they do not fit.

## Writing

Plain words a patient would use. Errors say what happened and what to do. Refusals never hint at a result and always
point to a doctor.
