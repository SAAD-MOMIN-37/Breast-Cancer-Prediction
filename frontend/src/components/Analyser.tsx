import { useCallback, useEffect, useRef, useState } from 'react'
import { analyse, loadImage, warmUp, TYPES, type Analysis, type ColourStats } from '../lib/slide'
import SlideView from './SlideView'

export interface Sample { file: string; type: number; mag: number; patient: string }

type State =
  | { kind: 'idle' }
  | { kind: 'working'; src: string; name: string }
  | { kind: 'done'; src: string; name: string; img: HTMLImageElement; result: Analysis }
  | { kind: 'error'; message: string }

const MAX_BYTES = 25 * 1024 * 1024

export default function Analyser() {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [samples, setSamples] = useState<Sample[]>([])
  const [stats, setStats] = useState<ColourStats | null>(null)
  const [over, setOver] = useState(false)
  const [modelReady, setModelReady] = useState<'loading' | 'ready' | 'failed'>('loading')
  const fileRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/samples/samples.json').then(r => r.json()).then(setSamples).catch(() => setSamples([]))
    fetch('/model/colour_stats.json').then(r => r.json()).then(setStats).catch(() => setStats(null))
    warmUp().then(() => setModelReady('ready'), () => setModelReady('failed'))
  }, [])

  const run = useCallback(async (src: Blob | string, name: string) => {
    if (src instanceof Blob) {
      if (!src.type.startsWith('image/')) { setState({ kind: 'error', message: 'That file is not an image. Use a PNG, JPEG or WebP picture of a slide.' }); return }
      if (src.size > MAX_BYTES) { setState({ kind: 'error', message: 'That image is over 25 MB. Export a smaller copy and try again.' }); return }
    }
    const url = typeof src === 'string' ? src : URL.createObjectURL(src)
    setState({ kind: 'working', src: url, name })
    try {
      const img = await loadImage(url)
      const result = await analyse(img, stats ?? { names: [], mean: [0, 0, 0, 0, 0, 0], std: [1, 1, 1, 1, 1, 1], threshold: Infinity })
      setState({ kind: 'done', src: url, name, img, result })
      requestAnimationFrame(() => resultRef.current?.focus({ preventScroll: true }))
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error && e.message.startsWith('This file') ? e.message : 'The model could not be loaded. Check your connection and try again.' })
    }
  }, [stats])

  const pick = (files: FileList | null) => { const f = files?.[0]; if (f) run(f, f.name) }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find(x => x.type.startsWith('image/'))
      if (f) run(f, 'Pasted image')
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [run])

  const busy = state.kind === 'working'
  const hasResult = state.kind === 'done' || state.kind === 'working'

  return (
    <section className={`analyser${hasResult ? ' has-result' : ''}`} aria-labelledby="an-h">
      <div className="an-copy">
        <h1 id="an-h">Drop in a biopsy slide. See where the model looks.</h1>
        <p>
          A neural network trained on 7,909 microscope images from 82 patients reads the tissue, names the most likely
          of eight tumour types and shades the areas that drove its answer. It runs on your device; the image is never uploaded.
        </p>
      </div>

      <div
        className={`glass${over ? ' over' : ''}${busy ? ' busy' : ''}`}
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files) }}
      >
        <div className="glass-label" aria-hidden="true">
          <span>Nucleus</span>
          <span>H&amp;E</span>
        </div>
        <button className="glass-drop" type="button" onClick={() => fileRef.current?.click()} disabled={busy}>
          <strong>{busy ? 'Reading the tissue…' : 'Choose a slide image'}</strong>
          <span>{busy ? state.name : 'or drop it here, or paste it. PNG, JPEG or WebP, H&E stained, 40× to 400×.'}</span>
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/tiff" hidden onChange={e => { pick(e.target.files); e.target.value = '' }} />
      </div>

      {samples.length > 0 && (
        <div className="tray">
          <p>No slide to hand? Try one from a patient the model never saw in training.</p>
          <ul>
            {samples.map(s => (
              <li key={s.file}>
                <button type="button" onClick={() => run(`/samples/${s.file}`, `${TYPES[s.type].name}, ${s.mag}×`)} disabled={busy}
                  aria-label={`Try a ${TYPES[s.type].name.toLowerCase()} sample at ${s.mag} times`}>
                  <img src={`/samples/${s.file}`} alt="" loading="lazy" width="120" height="80" />
                  <span>{TYPES[s.type].name}<small>{s.mag}×</small></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="an-status" aria-live="polite">
        {modelReady === 'loading' && 'Loading the model (about 10 MB, once)…'}
        {modelReady === 'failed' && 'The model did not load. Reload the page to try again.'}
      </p>

      {state.kind === 'error' && <p className="an-error" role="alert">{state.message}</p>}

      <div ref={resultRef} tabIndex={-1} className="an-result" aria-live="polite">
        {state.kind === 'working' && <SlideView src={state.src} result={null} name={state.name} />}
        {state.kind === 'done' && <SlideView src={state.src} result={state.result} name={state.name} />}
      </div>
    </section>
  )
}
