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


interface Patient { id: string; type: number; images: number; prob_malignant: number; predicted_type: number; binary_correct: boolean }

/** One dot per held-out patient, placed by how malignant the model found their slides on average. */
function PatientStrip({ patients }: { patients: Patient[] }) {
  const W = 1000, PAD = 28, R = 10, BASE = 74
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
                aria-label={`${TYPES[pt.type].name}, ${pt.images} images, model said ${Math.round(pt.prob_malignant * 100)}% likely cancer`} />
            </TooltipTrigger>
            <TooltipContent side="top" className="hl-tip">
              <strong>{TYPES[pt.type].name}</strong>
              <span>{TYPES[pt.type].malignant ? 'Cancer' : 'Not cancer'}, {pt.images} images</span>
              <span>Model said {Math.round(pt.prob_malignant * 100)}% likely cancer: {pt.binary_correct ? 'right' : 'wrong'}</span>
              <span>{pt.predicted_type === pt.type ? 'Named the exact type correctly' : `Thought it was ${TYPES[pt.predicted_type].name.toLowerCase()}`}</span>
            </TooltipContent>
          </Tooltip>
        ))}
        <text x={x(0)} y={BASE + 36} className="lab">Judged not cancer</text>
        <text x={x(0.5)} y={BASE + 36} className="lab mid">Cut-off</text>
        <text x={x(1)} y={BASE + 36} className="lab end">Judged cancer</text>
      </svg>
      <figcaption>
        <span><span className="key b" /> Really had no cancer</span>
        <span><span className="key m" /> Really had cancer</span>
        <span>Point at a dot for details.</span>
      </figcaption>
    </figure>
  )
}

/** 100 dots, `hit` of them filled: the plainest way to show a rate. */
function OutOf100({ hit, tone, label }: { hit: number; tone: 'b' | 'm'; label: string }) {
  return (
    <svg className={`grid100 ${tone}`} viewBox="0 0 100 100" role="img" aria-label={label}>
      {Array.from({ length: 100 }, (_, i) => (
        <circle key={i} cx={5 + (i % 10) * 10} cy={5 + Math.floor(i / 10) * 10} r={3.6} className={i < hit ? 'on' : undefined} />
      ))}
    </svg>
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
      <h2 id="rep-h">How often it gets it right</h2>
      <p className="rep-lede">
        We tested it on {t.patients} people it had never seen. Their {t.images.toLocaleString()} slide images were hidden from it while
        it learned, like an exam with questions a student has never practised. Testing on people it had already seen would make it
        look better than it really is.
      </p>

      <div className="plain">
        <div className="plain-item">
          <OutOf100 hit={Math.round(t.sensitivity * 100)} tone="m" label={`${Math.round(t.sensitivity * 100)} of 100 cancer images flagged`} />
          <p><strong>{Math.round(t.sensitivity * 100)} of every 100</strong> cancer images were correctly flagged as cancer.</p>
        </div>
        <div className="plain-item">
          <OutOf100 hit={Math.round(t.specificity * 100)} tone="b" label={`${Math.round(t.specificity * 100)} of 100 non-cancer images cleared`} />
          <p><strong>{Math.round(t.specificity * 100)} of every 100</strong> images without cancer were correctly cleared.</p>
        </div>
        <div className="plain-item">
          <p className="plain-big">{Math.round(t.patient_binary_accuracy * t.patients)} of {t.patients}</p>
          <p>people got the <strong>right overall answer</strong> when all of their images were looked at together.</p>
          <p className="plain-note">Naming the exact tumour type is much harder: right about {Math.round(t.type_accuracy * 100)} times in 100.</p>
        </div>
      </div>

      <Tabs defaultValue="patients" className="hl-tabs rep-tabs">
        <TabsList variant="line" className="hl-tabs-list">
          <TabsTrigger value="patients">Every test person</TabsTrigger>
          <TabsTrigger value="mistakes">What it mixes up</TabsTrigger>
          <TabsTrigger value="zoom">At each zoom level</TabsTrigger>
        </TabsList>
        <TabsContent value="patients">
          <p className="rep-images">
            Each dot is one person, placed by how likely the model thought their tissue was cancer. A dot on the correct side of the
            cut-off means the right answer for that person.
          </p>
          {patients.length > 0 && <PatientStrip patients={patients} />}
        </TabsContent>
        <TabsContent value="mistakes">
        <figure className="confusion">
          <figcaption>
            Each row is the real tumour type. The numbers show what share of its images (out of 100) the model gave each name. A dark
            diagonal means it named the type correctly; numbers elsewhere are the types it confuses. The first four types are not cancer,
            the last four are cancer.
          </figcaption>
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
          <p className="rep-images">
            Lab images are taken at four zoom levels, from 40 times to 400 times. It does about as well at the first three and a little
            worse at the closest zoom, where each image shows less of the tissue.
          </p>
          <table className="mag">
            <thead><tr><th scope="col">Zoom</th><th scope="col">Cancer or not, right</th><th scope="col">Exact type, right</th></tr></thead>
            <tbody>
              {Object.entries(t.by_magnification).map(([m, v]) => (
                <tr key={m}><th scope="row">{m}×</th><td>{Math.round(v.binary_accuracy * 100)} in 100</td><td>{Math.round(v.type_accuracy * 100)} in 100</td></tr>
              ))}
            </tbody>
          </table>
          <p className="fine">
            {t.patients} people is a small test, so real-world results could be different. For the exact figures, see the{' '}
            <a href="https://github.com/SAAD-MOMIN-37/Breast-Cancer-Prediction/blob/main/docs/MODEL.md" target="_blank" rel="noreferrer">model details</a>.
            HistoLens is a learning project, not a medical device.
          </p>
        </div>
        </TabsContent>
      </Tabs>
    </section>
  )
}
