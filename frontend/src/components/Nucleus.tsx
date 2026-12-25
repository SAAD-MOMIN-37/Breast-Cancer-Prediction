import { useMemo } from 'react'
import { norm } from '../lib/data'

// Draws a stylised cell nucleus from the "average" measurements, so the inputs have a shape:
// radius sets size, concavity and concave points carve dents, smoothness and fractal dimension
// roughen the edge, texture fills it with chromatin, symmetry stretches it.
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

export interface NucleusShape { path: string; dots: { x: number; y: number; s: number; o: number }[] }

/** Outline and chromatin dots for a nucleus centred at (160, 160) in a 320 x 320 box. */
export function nucleusShape(values: number[], seed = 7, dotScale = 1): NucleusShape {
  const n = (i: number) => norm(values, i)
  const R = 54 + n(0) * 66
  const dents = 1 + Math.round(n(7) * 6)
  const depth = n(6) * 0.3
  const wobble = 0.012 + n(4) * 0.045
  const freq = 9 + Math.round(n(9) * 10)
  const stretch = 1 + n(8) * 0.32
  const rand = rng(seed)
  const centres = Array.from({ length: dents }, (_, k) => (k / dents) * Math.PI * 2 + rand() * 0.6)
  const radius = (t: number) => {
    let cut = 0
    for (const c of centres) {
      const d = Math.atan2(Math.sin(t - c), Math.cos(t - c))
      cut += Math.exp(-(d * d) / (2 * 0.13 * 0.13))
    }
    return R * (1 + wobble * Math.sin(freq * t + 0.7) - depth * cut)
  }
  const pts = Array.from({ length: 160 }, (_, k) => {
    const t = (k / 160) * Math.PI * 2
    const r = radius(t)
    return [160 + Math.cos(t) * r * stretch, 160 + Math.sin(t) * r] as const
  })
  const path = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'
  const dotRand = rng(seed + 4)
  const count = Math.round((16 + n(1) * 70) * dotScale)
  const dots = Array.from({ length: count }, () => {
    const t = dotRand() * Math.PI * 2
    const r = Math.sqrt(dotRand()) * radius(t) * 0.82
    return { x: 160 + Math.cos(t) * r * stretch, y: 160 + Math.sin(t) * r, s: 1.6 + dotRand() * 3.2, o: 0.35 + dotRand() * 0.5 }
  })
  return { path, dots }
}

export default function Nucleus({ values, malignant }: { values: number[]; malignant: boolean }) {
  const shape = useMemo(() => nucleusShape(values), [values])

  return (
    <svg className="nucleus" viewBox="0 0 320 320" role="img" aria-label="Illustration of a cell nucleus drawn from the average measurements">
      <defs>
        <radialGradient id="cyto" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F4D3E2" />
          <stop offset="100%" stopColor="#F4D3E2" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nuc" cx="42%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#8C78C8" />
          <stop offset="100%" stopColor="#4A3784" />
        </radialGradient>
        <clipPath id="field"><circle cx="160" cy="160" r="158" /></clipPath>
      </defs>
      <g clipPath="url(#field)">
        <rect width="320" height="320" fill="#FBF9FD" />
        <ellipse cx="38" cy="58" rx="34" ry="26" fill="#EBDDF0" />
        <ellipse cx="286" cy="268" rx="40" ry="30" fill="#EBDDF0" />
        <ellipse cx="292" cy="44" rx="22" ry="18" fill="#F0E6F3" />
        <circle cx="160" cy="160" r="150" fill="url(#cyto)" />
        <path d={shape.path} fill="url(#nuc)" stroke={malignant ? '#B03468' : '#3B2C6E'} strokeWidth="2.5" />
        {shape.dots.map((d, k) => <circle key={k} cx={d.x} cy={d.y} r={d.s} fill="#2A1C52" opacity={d.o} />)}
      </g>
      <circle cx="160" cy="160" r="158" fill="none" stroke="#D9D2E6" strokeWidth="3" />
    </svg>
  )
}
