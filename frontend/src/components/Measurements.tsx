import { useState } from 'react'
import { GROUPS, MEASURES } from '../lib/data'
import MeasureField from './MeasureField'

interface Props { values: number[]; onChange: (i: number, v: number) => void }

export default function Measurements({ values, onChange }: Props) {
  const [group, setGroup] = useState(0)
  const g = GROUPS[group]
  return (
    <section className="measures" aria-labelledby="measures-h">
      <h2 id="measures-h">Measurements</h2>
      <div className="tabs" role="tablist" aria-label="Measurement summary">
        {GROUPS.map((t, gi) => (
          <button key={t.key} role="tab" id={`tab-${t.key}`} aria-controls="measure-rows" aria-selected={group === gi} onClick={() => setGroup(gi)}>
            {t.name}
          </button>
        ))}
      </div>
      <p className="hint">{g.hint}</p>
      <p className="legend"><span className="key b" />Typical benign<span className="key m" />Typical malignant<span className="tip">Arrow keys step, Shift steps by ten</span></p>
      <div className="fields" id="measure-rows" role="tabpanel" aria-labelledby={`tab-${g.key}`}>
        {MEASURES.map((m, k) => {
          const i = group * 10 + k
          return <MeasureField key={i} i={i} name={m} group={g.name.toLowerCase()} value={values[i]} onChange={v => onChange(i, v)} />
        })}
      </div>
    </section>
  )
}
