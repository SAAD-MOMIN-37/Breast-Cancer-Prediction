import { useEffect, useRef, useState } from 'react'
import { TYPES, type Analysis } from '../lib/slide'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const pct = (p: number) => (p > 0.995 ? 'over 99%' : p < 0.005 ? 'under 1%' : `${Math.round(p * 100)}%`)
const REGION = ['Centre', 'Top left', 'Top right', 'Bottom left', 'Bottom right']

export default function SlideView({ src, result, name }: { src: string; result: Analysis | null; name: string }) {
  const heatRef = useRef<HTMLCanvasElement>(null)
  const [showHeat, setShowHeat] = useState(true)
  const [opacity, setOpacity] = useState(0.85)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const c = heatRef.current
    if (!c || !result) return
    c.width = result.width; c.height = result.height
    c.getContext('2d')!.putImageData(result.heat, 0, 0)
  }, [result])

  const malignant = result ? result.probMalignant > 0.5 : false
  const sure = result ? Math.max(result.probMalignant, 1 - result.probMalignant) : 0
  const agree = result ? result.crops.filter(c => (c.probMalignant > 0.5) === malignant).length : 0
  const ok = result?.looksLikeSlide
  const box = result && active !== null ? result.crops[active].box : null
  const groups = [
    { name: 'Benign types', idx: [0, 1, 2, 3] },
    { name: 'Malignant types', idx: [4, 5, 6, 7] },
  ]

  return (
    <div className={`view${result ? '' : ' scanning'}`}>
      <figure className="view-img">
        <div className="frame" style={result ? { aspectRatio: `${result.width} / ${result.height}` } : undefined}>
          <img src={src} alt={`Slide being analysed: ${name}`} />
          <canvas ref={heatRef} className="heat" style={{ opacity: showHeat && ok ? opacity : 0 }} aria-hidden="true" />
          {box && result && (
            <span className="region-box" aria-hidden="true" style={{
              left: `${(box[0] / result.width) * 100}%`, top: `${(box[1] / result.height) * 100}%`,
              width: `${(box[2] / result.width) * 100}%`, height: `${(box[3] / result.height) * 100}%`,
            }} />
          )}
          {!result && <span className="scanline" aria-hidden="true" />}
        </div>
        {ok && (
          <figcaption className="heat-ctl">
            <label className="heat-switch">
              <Switch checked={showHeat} onCheckedChange={setShowHeat} className="hl-switch" />
              <span>Show where it looked</span>
            </label>
            <div className="heat-strength">
              <span id="strength-label">Strength</span>
              <Slider value={[opacity]} min={0.2} max={1} step={0.05} onValueChange={v => setOpacity(v[0])}
                disabled={!showHeat} aria-labelledby="strength-label" className="hl-slider" />
            </div>
          </figcaption>
        )}
      </figure>

      <div className="view-read">
        {!result ? (
          <p className="reading">Reading five regions of the slide…</p>
        ) : !ok ? (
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

            <Tabs defaultValue="regions" className="hl-tabs">
              <TabsList variant="line" className="hl-tabs-list">
                <TabsTrigger value="regions">Regions</TabsTrigger>
                <TabsTrigger value="types">Tumour types</TabsTrigger>
                <TabsTrigger value="about">This reading</TabsTrigger>
              </TabsList>

              <TabsContent value="regions">
                <p className="tab-lede">
                  The model read five overlapping squares of the slide. {agree} of 5 agree with the verdict
                  {agree < 4 ? ', so this slide is harder than most.' : '.'} Point at one to see it on the slide.
                </p>
                <ul className="regions" onMouseLeave={() => setActive(null)}>
                  {result.crops.map((c, k) => {
                    const [x, y, bw, bh] = c.box
                    const m = c.probMalignant > 0.5
                    return (
                      <li key={k}>
                        <button type="button" className={`region${active === k ? ' on' : ''}`}
                          onMouseEnter={() => setActive(k)} onFocus={() => setActive(k)} onBlur={() => setActive(null)}
                          aria-label={`${REGION[k]} region: read as ${m ? 'malignant' : 'benign'}, ${pct(m ? c.probMalignant : 1 - c.probMalignant)}`}>
                          <span className="region-img" style={{
                            backgroundImage: `url(${src})`,
                            backgroundSize: `${(result.width / bw) * 100}% ${(result.height / bh) * 100}%`,
                            backgroundPosition: `${result.width > bw ? (x / (result.width - bw)) * 100 : 0}% ${result.height > bh ? (y / (result.height - bh)) * 100 : 0}%`,
                          }} />
                          <span className="region-name">{REGION[k]}</span>
                          <span className={`region-vote ${m ? 'm' : 'b'}`}>{m ? 'Malignant' : 'Benign'} {pct(m ? c.probMalignant : 1 - c.probMalignant)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </TabsContent>

              <TabsContent value="types">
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
              </TabsContent>

              <TabsContent value="about">
                <dl className="about">
                  <div><dt>Where it ran</dt><dd>On this device, in {(result.ms / 1000).toFixed(1)} s. The image was not uploaded.</dd></div>
                  <div><dt>Slide check</dt><dd>Passed: the colours and texture match H&amp;E stained breast tissue.</dd></div>
                  <div><dt>Model</dt><dd>EfficientNet-B0 trained on BreakHis, 94.9% right on benign or malignant for patients it never saw.</dd></div>
                </dl>
                <p className="fine">A learning project, not a diagnosis. Only a pathologist can diagnose a biopsy.</p>
              </TabsContent>
            </Tabs>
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
