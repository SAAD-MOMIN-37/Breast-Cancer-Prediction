import { useEffect, useId, useState } from 'react'
import { decimalsFor, stats, stepFor } from '../lib/data'

interface Props { i: number; name: string; group: string; value: number; onChange: (v: number) => void }

const clampTo = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/** One measurement: a slider over the dataset's range with the benign and malignant averages marked,
 *  and a number box with step buttons that also accepts typed values outside that range. */
export default function MeasureField({ i, name, group, value, onChange }: Props) {
  const id = useId()
  const lo = stats.min[i], hi = stats.max[i]
  const step = stepFor(i)
  const dp = decimalsFor(step) + 1
  const show = (v: number) => v.toFixed(dp)
  const [draft, setDraft] = useState(show(value))
  const [editing, setEditing] = useState(false)
  useEffect(() => { if (!editing) setDraft(show(value)) }, [value, editing]) // eslint-disable-line react-hooks/exhaustive-deps

  const pos = (v: number) => `${((clampTo(v, lo, hi) - lo) / (hi - lo)) * 100}%`
  const nudge = (dir: number, big = false) => onChange(+(value + dir * step * (big ? 10 : 1)).toFixed(dp + 1))
  const commit = () => {
    const v = parseFloat(draft.replace(',', '.'))
    if (Number.isFinite(v) && v >= 0) onChange(v)
    else setDraft(show(value))
    setEditing(false)
  }
  const outside = value < lo ? 'Below every biopsy in the dataset' : value > hi ? 'Above every biopsy in the dataset' : ''
  const nearer = Math.abs(value - stats.malignant[i]) < Math.abs(value - stats.benign[i]) ? 'm' : 'b'

  return (
    <div className="field">
      <label htmlFor={id} className="f-name">{name}</label>
      <div className={`stepper${outside ? ' warn' : ''}`}>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={e => nudge(-1, e.shiftKey)} disabled={value <= 0}>−</button>
        <input
          id={id} type="text" inputMode="decimal" autoComplete="off" spellCheck={false}
          value={draft} aria-describedby={outside ? `${id}-w` : undefined}
          onFocus={e => { setEditing(true); e.currentTarget.select() }}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') { setDraft(show(value)); setEditing(false); e.currentTarget.blur() }
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault(); setEditing(false); nudge(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey)
            }
          }}
        />
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={e => nudge(1, e.shiftKey)}>+</button>
      </div>
      <div className="rail">
        <div className="rail-track" aria-hidden="true">
          <span className={`rail-fill ${nearer}`} style={{ width: pos(value) }} />
          <span className="tick b" style={{ left: pos(stats.benign[i]) }} />
          <span className="tick m" style={{ left: pos(stats.malignant[i]) }} />
        </div>
        <input
          type="range" min={lo} max={hi} step={step} value={clampTo(value, lo, hi)}
          onChange={e => onChange(parseFloat(e.target.value))}
          aria-label={`${name}, ${group}`} aria-valuetext={show(value)}
        />
      </div>
      <div className="f-foot" aria-hidden={!outside}>
        {outside ? <span className="warn-text" id={`${id}-w`}>{outside}</span> : <><span>{show(lo)}</span><span>{show(hi)}</span></>}
      </div>
    </div>
  )
}
