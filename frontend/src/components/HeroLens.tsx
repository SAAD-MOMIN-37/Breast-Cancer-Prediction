import { useEffect, useRef, useState } from 'react'
import { analyse, loadImage, warmUp, TYPES, type Analysis, type ColourStats } from '../lib/slide'
import type { Sample } from './Analyser'

/**
 * The page's opening image: one held-out slide seen through a round "eyepiece". Once the model has loaded, it reads
 * the slide for real and its heat map fades in, so the first thing a visitor sees is the tool's actual output.
 */
export default function HeroLens({ sample, stats, onOpen }: { sample: Sample; stats: ColourStats | null; onOpen: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [result, setResult] = useState<Analysis | null>(null)
  const src = `/samples/${sample.file}`

  useEffect(() => {
    let live = true
    ;(async () => {
      await warmUp()
      const img = await loadImage(src)
      const r = await analyse(img, stats ?? { names: [], mean: [0, 0, 0, 0, 0, 0], std: [1, 1, 1, 1, 1, 1], threshold: Infinity })
      if (!live || !r.looksLikeSlide) return
      const c = canvasRef.current
      if (c) { c.width = r.width; c.height = r.height; c.getContext('2d')!.putImageData(r.heat, 0, 0) }
      setResult(r)
    })().catch(() => {})
    return () => { live = false }
  }, [src, stats])

  const type = TYPES[sample.type].name
  const malignant = result ? result.probMalignant > 0.5 : false
  const sure = result ? Math.round(Math.max(result.probMalignant, 1 - result.probMalignant) * 100) : 0

  return (
    <figure className="lens">
      <div className="lens-eye">
        <img src={src} alt={`Microscope image of ${type.toLowerCase()} at ${sample.mag} times magnification`} />
        <canvas ref={canvasRef} className={result ? 'on' : ''} aria-hidden="true" />
      </div>
      <figcaption>
        <p className="lens-what">{type}, {sample.mag}×, from a patient the model never saw in training.</p>
        <p className="lens-read" aria-live="polite">
          {result
            ? <>Read as <strong className={malignant ? 'm' : 'b'}>{malignant ? 'malignant' : 'benign'}</strong>, {sure}% sure. The bright areas drove the answer.</>
            : 'Reading this slide on your device…'}
        </p>
        {result && <button type="button" className="lens-open" onClick={onOpen}>See the full reading</button>}
      </figcaption>
    </figure>
  )
}
