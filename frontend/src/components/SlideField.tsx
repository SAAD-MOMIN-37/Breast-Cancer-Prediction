import { useMemo } from 'react'
import { cases, type Case } from '../lib/data'
import { nucleusShape } from './Nucleus'

// The hero: real biopsies from the dataset laid out like nuclei on a stained slide.
// Each outline is drawn from that record's own measurements; pick one to open it in the classifier.
const COLS = 8
const CELL = 120

function jitter(k: number) {
  const x = Math.sin(k * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

export default function SlideField({ activeId, onPick }: { activeId: number | null; onPick: (c: Case) => void }) {
  const cells = useMemo(() => {
    const shown = cases.map((c, k) => ({ c, k })).sort((a, b) => jitter(a.c.id) - jitter(b.c.id))
    return shown.map(({ c }, k) => {
      const col = k % COLS, row = Math.floor(k / COLS)
      const x = col * CELL + CELL / 2 + (jitter(k + 1) - 0.5) * 34 + (row % 2) * 18
      const y = row * CELL * 0.86 + CELL / 2 + (jitter(k + 50) - 0.5) * 26
      const scale = 0.36 + jitter(k + 9) * 0.08
      return { c, x, y, scale, shape: nucleusShape(c.values, 7 + (c.id % 13), 0.45) }
    })
  }, [])
  const rows = Math.ceil(cases.length / COLS)
  return (
    <svg className="slide" viewBox={`0 0 ${COLS * CELL + 18} ${rows * CELL * 0.86 + CELL * 0.3}`} role="group" aria-label="Real biopsies from the dataset">
      {cells.map(({ c, x, y, scale, shape }) => {
        const m = c.label === 'Malignant'
        return (
          <g
            key={c.id} className={`cell ${m ? 'm' : 'b'}${activeId === c.id ? ' on' : ''}`}
            transform={`translate(${x - 160 * scale} ${y - 160 * scale}) scale(${scale})`}
            
            role="button" tabIndex={0} aria-label={`Open record ${c.id}, ${c.label.toLowerCase()}`}
            onClick={() => onPick(c)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(c) } }}
          >
            <title>{`Record ${c.id}: ${c.label.toLowerCase()}`}</title>
            <circle className="halo" cx="160" cy="160" r="128" />
            <path className="body" d={shape.path} />
            {shape.dots.map((d, k) => <circle key={k} cx={d.x} cy={d.y} r={d.s * 1.4} className="chrom" opacity={d.o} />)}
          </g>
        )
      })}
    </svg>
  )
}
