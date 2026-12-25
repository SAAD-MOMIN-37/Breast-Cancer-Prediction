import { useEffect, useState } from 'react'
import { TYPES } from '../lib/slide'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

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

interface Patient { id: string; type: number; images: number; prob_malignant: number; predicted_type: number; binary_correct: boolean }

/** One dot per held-out patient, placed by how malignant the model found their slides on average. */
function PatientStrip({ patients }: { patients: Patient[] }) {
  const W = 680, PAD = 24, R = 9, BASE = 70
  const x = (v: number) => PAD + v * (W - 2 * PAD)
  // Stack dots upward where they would overlap, nearest the axis first.
  const placed: { pt: Patient; cx: number; cy: number }[] = []
  for (const pt of [...patients].sort((a, b) => a.prob_malignant - b.prob_malignant)) {
    const cx = x(pt.prob_malignant)
    let lane = 0
    while (placed.some(d => Math.abs(d.cx - cx) < 2 * R + 1.5 && d.cy === BASE - lane * (2 * R + 2))) lane++
    placed.push({ pt, cx, cy: BASE - lane * (2 * R + 2) })
  }
  const top = Math.min(...placed.map(d => d.cy)) - R - 6
  return (
    <figure className="strip">
      <svg viewBox={`0 ${top} ${W} ${BASE + 44 - top}`} role="img"
        aria-label={`${patients.filter(d => d.binary_correct).length} of ${patients.length} test patients fall on the correct side of the 50% line.`}>
        <line x1={x(0)} x2={x(1)} y1={BASE + R + 6} y2={BASE + R + 6} className="axis" />
        <line x1={x(0.5)} x2={x(0.5)} y1={top + 4} y2={BASE + R + 12} className="cut" />
        {placed.map(({ pt, cx, cy }) => (
          <Tooltip key={pt.id}>
            <TooltipTrigger asChild>
              <circle cx={cx} cy={cy} r={R} className={pt.type >= 4 ? 'm' : 'b'} tabIndex={0}
                aria-label={`${TYPES[pt.type].name}, ${pt.images} images, read ${Math.round(pt.prob_malignant * 100)}% malignant`} />
            </TooltipTrigger>
            <TooltipContent side="top" className="hl-tip">
              <strong>{TYPES[pt.type].name}</strong>
              <span>{pt.images} images, read {Math.round(pt.prob_malignant * 100)}% malignant on average</span>
              <span>{pt.predicted_type === pt.type ? 'Type named correctly' : `Type read as ${TYPES[pt.predicted_type].name.toLowerCase()}`}</span>
            </TooltipContent>
          </Tooltip>
        ))}
        <text x={x(0)} y={BASE + 36} className="lab">0% malignant</text>
        <text x={x(0.5)} y={BASE + 36} className="lab mid">50%</text>
        <text x={x(1)} y={BASE + 36} className="lab end">100%</text>
      </svg>
      <figcaption>
        <span className="key b" /> truly benign <span className="key m" /> truly malignant. Each dot is one patient; the line is the cut-off.
      </figcaption>
    </figure>
  )
}

export default function ReportCard() {
  const [r, setR] = useState<Report | null>(null)
  const [patients, setPatients] = useState<Patient[]>([])
  useEffect(() => {
    fetch('/model/report.json').then(x => x.json()).then(setR).catch(() => setR(null))
    fetch('/model/patients.json').then(x => x.json()).then(setPatients).catch(() => setPatients([]))
  }, [])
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

      <Tabs defaultValue="patients" className="hl-tabs rep-tabs">
        <TabsList variant="line" className="hl-tabs-list">
          <TabsTrigger value="patients">Each patient</TabsTrigger>
          <TabsTrigger value="mistakes">Where the mistakes go</TabsTrigger>
          <TabsTrigger value="zoom">By magnification</TabsTrigger>
        </TabsList>
        <TabsContent value="patients">
      {patients.length > 0 && <PatientStrip patients={patients} />}

      <p className="rep-images">
        Image by image, it is right about benign or malignant {p(t.binary_accuracy)} of the time: it catches {p(t.sensitivity)} of
        malignant images and clears {p(t.specificity)} of benign ones. Naming the exact tumour type is harder, at {p(t.type_accuracy)}.
      </p>

        </TabsContent>
        <TabsContent value="mistakes">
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

        </TabsContent>
        <TabsContent value="zoom">
        <div className="rep-side">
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
        </TabsContent>
      </Tabs>
    </section>
  )
}
