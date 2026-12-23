import { useEffect, useRef, useState } from 'react'
import { TYPES, type Analysis } from '../lib/slide'

const pct = (p: number) => (p > 0.995 ? 'over 99%' : p < 0.005 ? 'under 1%' : `${Math.round(p * 100)}%`)

export default function SlideView({ src, result, name }: { src: string; result: Analysis | null; name: string }) {
  const heatRef = useRef<HTMLCanvasElement>(null)
  const [showHeat, setShowHeat] = useState(true)
  const [opacity, setOpacity] = useState(0.85)

  useEffect(() => {
    const c = heatRef.current
    if (!c || !result) return
    c.width = result.width; c.height = result.height
    c.getContext('2d')!.putImageData(result.heat, 0, 0)
  }, [result])

  const malignant = result ? result.probMalignant > 0.5 : false
  const sure = result ? Math.max(result.probMalignant, 1 - result.probMalignant) : 0
  const agree = result ? result.crops.filter(c => (c.probMalignant > 0.5) === malignant).length : 0
  const groups = [
    { name: 'Benign types', idx: [0, 1, 2, 3] },
    { name: 'Malignant types', idx: [4, 5, 6, 7] },
  ]

  return (
    <div className={`view${result ? '' : ' scanning'}`}>
      <figure className="view-img">
        <div className="frame" style={result ? { aspectRatio: `${result.width} / ${result.height}` } : undefined}>
          <img src={src} alt={`Slide being analysed: ${name}`} />
          <canvas ref={heatRef} className="heat" style={{ opacity: showHeat && result?.looksLikeSlide ? opacity : 0 }} aria-hidden="true" />
          {!result && <span className="scanline" aria-hidden="true" />}
        </div>
        {result?.looksLikeSlide && (
          <figcaption className="heat-ctl">
            <label className="switch">
              <input type="checkbox" checked={showHeat} onChange={e => setShowHeat(e.target.checked)} />
              <span>Highlight where the model looked</span>
            </label>
            <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={e => setOpacity(+e.target.value)}
              disabled={!showHeat} aria-label="How much to dim the rest" />
          </figcaption>
        )}
      </figure>

      <div className="view-read">
        {!result ? (
          <p className="reading">Reading five regions of the slide…</p>
        ) : !result.looksLikeSlide ? (
          <NotASlide />
        ) : (
          <>
            <p className="v-lede">The model reads this tissue as</p>
            <p className={`v-call ${malignant ? 'm' : 'b'}`}>{malignant ? 'malignant' : 'benign'}</p>
            <p className="v-sub">
              {pct(sure)} sure. Most likely <strong>{TYPES[result.top].name.toLowerCase()}</strong> ({pct(result.probs[result.top])}).
            </p>
            <div className="split" aria-hidden="true">
              <span className="split-fill" style={{ width: `${result.probMalignant * 100}%` }} />
              <span className="split-mid" />
            </div>
            <div className="split-ends" aria-hidden="true"><span>Benign</span><span>Malignant</span></div>

            <div className="types">
              {groups.map(g => (
                <div key={g.name}>
                  <h3>{g.name}</h3>
                  <ul>
                    {g.idx.map(k => (
                      <li key={k} className={k === result.top ? 'is-top' : ''}>
                        <span>{TYPES[k].name}</span>
                        <span className="bar"><i className={TYPES[k].malignant ? 'm' : 'b'} style={{ width: `${result.probs[k] * 100}%` }} /></span>
                        <span className="num">{pct(result.probs[k])}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="crops">
              <span className="dots" aria-hidden="true">
                {result.crops.map((c, k) => <i key={k} className={c.probMalignant > 0.5 ? 'm' : 'b'} />)}
              </span>
              {agree} of 5 regions agree.
              {agree < 4 && ' The regions disagree, so this slide is harder than most.'}
            </p>
            <p className="fine">Analysed on this device in {(result.ms / 1000).toFixed(1)} s. A learning project, not a diagnosis.</p>
          </>
        )}
      </div>
    </div>
  )
}

/** Shown instead of any verdict when the picture is not a microscope slide. */
export function NotASlide({ title = 'This is not a microscope slide, so there is no result.' }: { title?: string }) {
  return (
    <div className="blocked" role="alert">
      <p className="b-title">{title}</p>
      <p>
        This tool only reads images of biopsy tissue taken through a lab microscope, the pink and purple pictures a
        pathologist looks at. A photo of the breast or skin cannot show whether there is cancer, to this tool or to anyone.
      </p>
      <p className="b-head">If you have noticed a change</p>
      <ul>
        <li>A new lump, thickening, dimpled skin, nipple changes or discharge are worth checking.</li>
        <li>Most lumps are not cancer, but only a doctor can tell, usually with an exam, a scan or a biopsy.</li>
        <li>Book an appointment with a doctor or a breast clinic. It is quick, and early checks matter.</li>
      </ul>
    </div>
  )
}
