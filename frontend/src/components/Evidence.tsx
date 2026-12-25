import { useMemo } from 'react'
import { GROUPS, MEASURES, model } from '../lib/data'
import { pct, width } from '../lib/format'
import type { Prediction } from '../model/ensemble'

export default function Evidence({ values, result }: { values: number[]; result: Prediction }) {
  // Logistic-regression contribution of each input: coefficient × standardised value.
  const drivers = useMemo(() => values
    .map((v, i) => ({ i, c: model.lr.coef[i] * ((v - model.mean[i]) / model.scale[i]) }))
    .sort((a, b) => Math.abs(b.c) - Math.abs(a.c))
    .slice(0, 5), [values])
  const top = Math.max(...drivers.map(d => Math.abs(d.c)), 1e-9)
  const parts = [
    { name: 'Logistic regression', p: result.parts.lr },
    { name: 'Support vector machine', p: result.parts.svm },
    { name: 'Gradient-boosted trees', p: result.parts.xgb },
  ]
  return (
    <aside className="evidence">
      <section>
        <h2>What each model says</h2>
        <p className="hint">Probability of malignancy from each model. The verdict is their average.</p>
        <ul className="agree">
          {parts.map(p => (
            <li key={p.name}>
              <span>{p.name}</span>
              <span className="track"><i className={p.p > 0.5 ? 'm' : 'b'} style={{ width: width(p.p) }} /></span>
              <span className="val">{pct(p.p)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Measurements weighing most</h2>
        <p className="hint">From the logistic regression. Bars to the right push towards malignant, to the left towards benign.</p>
        <ul className="drivers">
          {drivers.map(d => (
            <li key={d.i}>
              <span>{MEASURES[d.i % 10]}, {GROUPS[Math.floor(d.i / 10)].name.toLowerCase()}</span>
              <span className="axis">
                <i className={d.c > 0 ? 'm right' : 'b left'} style={{ width: `${(Math.abs(d.c) / top) * 50}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
