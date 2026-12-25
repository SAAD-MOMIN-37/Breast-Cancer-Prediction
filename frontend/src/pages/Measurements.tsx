import { useMemo, useState } from 'react'
import Nucleus from '../components/Nucleus'
import Measurements from '../components/Measurements'
import Evidence from '../components/Evidence'
import Counter from '../components/Counter'
import SlideField from '../components/SlideField'
import { cases, model, stats, type Case, type Label } from '../lib/data'
import { width } from '../lib/format'
import { predict } from '../model/ensemble'

export default function MeasurementsPage() {
  const [values, setValues] = useState(() => cases[0].values.slice())
  const [source, setSource] = useState(`Malignant biopsy, record ${cases[0].id}`)
  const [activeId, setActiveId] = useState<number | null>(cases[0].id)
  const result = useMemo(() => predict(model, values), [values])
  const malignant = result.diagnosis === 'Malignant'

  const change = (i: number, v: number) => {
    if (!Number.isFinite(v)) return
    setValues(prev => prev.map((x, j) => (j === i ? v : x)))
    setSource('Your edited values')
    setActiveId(null)
  }
  const open = (c: Case, scroll = false) => {
    setValues(c.values.slice())
    setSource(`${c.label} biopsy, record ${c.id}`)
    setActiveId(c.id)
    if (scroll) document.getElementById('tool')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const load = (label?: Label) => {
    const pool = label ? cases.filter(c => c.label === label) : cases
    open(pool[Math.floor(Math.random() * pool.length)])
  }

  return (
    <div className="m-page">
      <section className="intro" aria-labelledby="intro-h">
        <div className="intro-copy">
          <h1 id="intro-h">Have the 30 measurements instead?</h1>
          <p>
            Fine-needle aspiration reports often list nucleus measurements rather than images. This second tool
            takes those 30 numbers and lets three models vote, trained on the Wisconsin Diagnostic dataset.
          </p>
          <div className="intro-actions">
            <a className="cta" href="#tool">Open the classifier</a>
            <a href="#m-method">How it was built</a>
          </div>
        </div>
        <figure className="intro-field">
          <SlideField activeId={activeId} onPick={c => open(c, true)} />
          <figcaption>
            <span className="key b" />Benign<span className="key m" />Malignant
            <span className="cap-note">48 real biopsies, each drawn from its own measurements. Pick one to open it.</span>
          </figcaption>
        </figure>
      </section>

      <section className="hero" id="tool" aria-live="polite">
        <Nucleus values={values} malignant={malignant} />
        <div className="verdict">
          <p className="lede">From 30 measurements of the cell nuclei in a fine-needle biopsy, three models judge this tumour</p>
          <p className={`call ${malignant ? 'm' : 'b'}`}>{malignant ? 'malignant' : 'benign'}</p>
          <p className="prob">with {result.confidence > 0.999 ? 'over ' : ''}<Counter value={Math.min(result.confidence * 100, 99.9)} decimals={1} suffix="%" fontSize="1em" fontWeight={700} textColor="currentColor" duration={0.45} padding={0} gap={0} fade={0} intro={false} motionBlur={false} className="prob-num" /> combined probability.</p>
          <div className="scale" aria-hidden="true">
            <span className="fill" style={{ width: width(result.probMalignant) }} />
            <span className="mid" />
          </div>
          <div className="scale-ends" aria-hidden="true"><span>Benign</span><span>Malignant</span></div>
          <div className="load">
            <p>Showing: <strong>{source}</strong></p>
            <div className="btns">
              <button onClick={() => load('Benign')}>Load a benign biopsy</button>
              <button onClick={() => load('Malignant')}>Load a malignant biopsy</button>
              <button onClick={() => { setValues(stats.mean.slice()); setSource('Dataset averages'); setActiveId(null) }}>Reset to averages</button>
            </div>
          </div>
        </div>
      </section>

      <p className="caution">A learning project, not a medical device. It cannot diagnose anyone.</p>

      <main className="work">
        <Measurements values={values} onChange={change} />
        <Evidence values={values} result={result} />
      </main>

      <section className="method" id="m-method">
        <h2>Method</h2>
        <p>
          The models were trained on the Wisconsin Diagnostic Breast Cancer dataset: 569 biopsies, each described by ten
          nucleus measurements summarised as an average, a variation and a largest value. A logistic regression, an RBF
          support vector machine and gradient-boosted trees vote with equal weight on standardised inputs.
        </p>
        <p>
          The trained weights are bundled with this page and the arithmetic runs in your browser, matching the original
          Python models to seven decimal places. Nothing you enter leaves your device. The drawing above is an
          illustration of the average measurements, not a real cell.
        </p>
      </section>

    </div>
  )
}
