import { useEffect, useState } from 'react'
import { TYPES } from '../lib/slide'

interface Test {
  images: number; patients: number
  type_accuracy: number; type_balanced_accuracy: number
  binary_accuracy: number; binary_balanced_accuracy: number; sensitivity: number; specificity: number; binary_auc: number | null
  type_confusion: number[][]
  by_magnification: Record<string, { binary_accuracy: number; type_accuracy: number }>
  patient_type_accuracy: number; patient_binary_accuracy: number
}
interface Report { split_counts: Record<string, { images: number; patients: number }>; test: Test }

const p = (v: number) => `${(v * 100).toFixed(1)}%`

export default function ReportCard() {
  const [r, setR] = useState<Report | null>(null)
  useEffect(() => { fetch('/model/report.json').then(x => x.json()).then(setR).catch(() => setR(null)) }, [])
  if (!r) return null
  const t = r.test
  const short = ['Aden.', 'Fibro.', 'Phyll.', 'Tub.', 'Ductal', 'Lobular', 'Mucin.', 'Papill.']

  return (
    <section className="report" id="accuracy" aria-labelledby="rep-h">
      <h2 id="rep-h">How often it is right</h2>
      <p className="rep-lede">
        Measured on {t.patients} patients ({t.images.toLocaleString()} images) whose slides were kept out of training entirely.
        Splitting by patient matters: images from one person look alike, and mixing them across training and testing
        inflates scores.
      </p>

      <dl className="rep-figures">
        <div><dt>Benign or malignant, per image</dt><dd>{p(t.binary_accuracy)}</dd></div>
        <div><dt>Malignant slides caught</dt><dd>{p(t.sensitivity)}</dd></div>
        <div><dt>Benign slides cleared</dt><dd>{p(t.specificity)}</dd></div>
        <div><dt>Exact tumour type, per image</dt><dd>{p(t.type_accuracy)}</dd></div>
      </dl>

      <div className="rep-grid">
        <figure className="confusion">
          <figcaption>Where the tumour-type mistakes go. Each row is the true type; shading shows the share of its images given each answer.</figcaption>
          <table>
            <thead>
              <tr><th scope="col"><span className="sr">True type</span></th>{short.map((s, k) => <th key={k} scope="col" title={TYPES[k].name}>{s}</th>)}</tr>
            </thead>
            <tbody>
              {t.type_confusion.map((row, i) => {
                const total = row.reduce((a, v) => a + v, 0) || 1
                return (
                  <tr key={i}>
                    <th scope="row">{TYPES[i].name}</th>
                    {row.map((v, j) => {
                      const share = v / total
                      return (
                        <td key={j} className={`${i === j ? 'diag' : ''}${share > 0.55 ? ' dark' : ''}`} style={{ ['--s' as string]: share.toFixed(3) }}
                          title={`${TYPES[i].name} read as ${TYPES[j].name}: ${v} of ${total}`}>
                          {v > 0 ? Math.round(share * 100) : ''}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </figure>

        <div className="rep-side">
          <h3>By magnification</h3>
          <table className="mag">
            <thead><tr><th scope="col">Zoom</th><th scope="col">Benign or malignant</th><th scope="col">Exact type</th></tr></thead>
            <tbody>
              {Object.entries(t.by_magnification).map(([m, v]) => (
                <tr key={m}><th scope="row">{m}×</th><td>{p(v.binary_accuracy)}</td><td>{p(v.type_accuracy)}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>Per patient</h3>
          <p>
            Averaging every image from the same patient, it calls {p(t.patient_binary_accuracy)} of patients correctly as benign or
            malignant and names the exact type for {p(t.patient_type_accuracy)}.
          </p>
          <p className="fine">
            {t.patients} test patients is a small sample, so expect real-world results to vary. This is a portfolio project,
            not a validated medical device.
          </p>
        </div>
      </div>
    </section>
  )
}
