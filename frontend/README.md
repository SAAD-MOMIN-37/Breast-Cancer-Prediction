# Nucleus (web)

Static React site. `src/model/model.json` is the trained soft-voting ensemble (logistic regression, RBF SVM with libsvm's Platt scaling and pairwise coupling, XGBoost trees) exported from `backend/models`; `src/model/ensemble.ts` reproduces its probabilities in the browser to within 1e-6. No server or keys are needed.

```bash
npm install && npm run build
npx wrangler pages deploy dist --project-name saad-cancer-prediction
```
