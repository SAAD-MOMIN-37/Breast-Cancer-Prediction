// In-browser port of the trained soft-voting ensemble (Logistic Regression + RBF SVM + XGBoost).
// Weights come from model.json, exported from the original scikit-learn / XGBoost pickles.
export interface EnsembleModel {
  features: string[]; mean: number[]; scale: number[]
  lr: { coef: number[]; b: number }
  svc: { gamma: number; sv: number[][]; alpha: number[]; b: number; A: number; B: number }
  xgb: [number[], number[], number[], number[], number[]][]
}
export interface Prediction { diagnosis: 'Benign' | 'Malignant'; confidence: number; probBenign: number; probMalignant: number; parts: { lr: number; svm: number; xgb: number } }

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

// libsvm's Platt sigmoid followed by its pairwise-coupling solver, reproduced exactly for two classes.
function svmProba(m: EnsembleModel['svc'], x: number[]): number {
  let f = m.b
  for (let i = 0; i < m.sv.length; i++) {
    const s = m.sv[i]; let d = 0
    for (let j = 0; j < x.length; j++) { const t = s[j] - x[j]; d += t * t }
    f += m.alpha[i] * Math.exp(-m.gamma * d)
  }
  const fApB = -f * m.A + m.B
  let r01 = fApB >= 0 ? Math.exp(-fApB) / (1 + Math.exp(-fApB)) : 1 / (1 + Math.exp(fApB))
  r01 = Math.min(Math.max(r01, 1e-7), 1 - 1e-7)
  const r = [[0, r01], [1 - r01, 0]]
  const Q = [[r[1][0] ** 2, -r[1][0] * r[0][1]], [-r[0][1] * r[1][0], r[0][1] ** 2]]
  const p = [0.5, 0.5], Qp = [0, 0]
  for (let it = 0; it < 100; it++) {
    let pQp = 0
    for (let t = 0; t < 2; t++) { Qp[t] = Q[t][0] * p[0] + Q[t][1] * p[1]; pQp += p[t] * Qp[t] }
    if (Math.max(Math.abs(Qp[0] - pQp), Math.abs(Qp[1] - pQp)) < 0.0025) break
    for (let t = 0; t < 2; t++) {
      const diff = (-Qp[t] + pQp) / Q[t][t]
      p[t] += diff
      pQp = (pQp + diff * (diff * Q[t][t] + 2 * Qp[t])) / (1 + diff) / (1 + diff)
      for (let j = 0; j < 2; j++) { Qp[j] = (Qp[j] + diff * Q[t][j]) / (1 + diff); p[j] /= 1 + diff }
    }
  }
  return p[1]
}

function xgbProba(trees: EnsembleModel['xgb'], x: number[]): number {
  let margin = 0 // base_score 0.5 -> logit 0
  for (const [F, T, Y, N, L] of trees) {
    let i = 0
    while (F[i] >= 0) i = x[F[i]] < T[i] ? Y[i] : N[i]
    margin += L[i]
  }
  return sigmoid(margin)
}

export function predict(m: EnsembleModel, raw: number[]): Prediction {
  const x = raw.map((v, i) => (v - m.mean[i]) / m.scale[i])
  let z = m.lr.b
  for (let i = 0; i < x.length; i++) z += m.lr.coef[i] * x[i]
  const lr = sigmoid(z), svm = svmProba(m.svc, x), xgb = xgbProba(m.xgb, x)
  const pm = (lr + svm + xgb) / 3
  const malignant = pm > 0.5
  return { diagnosis: malignant ? 'Malignant' : 'Benign', confidence: malignant ? pm : 1 - pm, probBenign: 1 - pm, probMalignant: pm, parts: { lr, svm, xgb } }
}
