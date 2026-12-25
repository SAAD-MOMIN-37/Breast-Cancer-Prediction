# HistoLens web app

Static React + Vite site, deployed to Cloudflare Pages. The slide model (`public/model/model.onnx`) runs in the browser
through onnxruntime-web, and `src/model/ensemble.ts` reproduces the measurements ensemble, so no server or keys are needed.

```bash
npm install
npm run dev       # http://localhost:3001
npm run build
```

See the [project README](../README.md) and [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md).
