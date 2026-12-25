# Security

## How HistoLens is built to be safe

| Risk | How it is handled |
|---|---|
| Medical images leaking | The web app never uploads images. They are decoded and scored in the browser tab |
| API keys or secrets leaking | There are none. The site needs no keys, accounts or database |
| Third-party scripts | Blocked by Content-Security-Policy: `script-src 'self' 'wasm-unsafe-eval'`, no analytics |
| Data sent elsewhere | `connect-src 'self' blob: data:` stops calls to other origins |
| Clickjacking | `frame-ancestors 'none'` |
| Decompression bombs (API) | Uploads capped at 25 MB and 40 megapixels |
| Malformed input (API) | Pydantic validation; unknown fields rejected; errors never include stack traces |
| Harmful answers to photos | Refusal layers in [docs/SAFETY.md](docs/SAFETY.md) |

## Reporting a problem

Please do not open a public issue for a security problem. Contact the maintainer through the
[GitHub profile](https://github.com/SAAD-MOMIN-37) instead, with steps to reproduce. You should get a reply within a week.

## Scope

In scope: this repository and https://saad-cancer-prediction.pages.dev.
Out of scope: medical accuracy claims. HistoLens is not a medical device; see the [model card](docs/MODEL.md).
