import { useEffect, useState } from 'react'
import Analyser from './components/Analyser'
import ReportCard from './components/ReportCard'
import MeasurementsPage from './pages/Measurements'

const REPO = 'https://github.com/SAAD-MOMIN-37/Breast-Cancer-Prediction'
type Route = '/' | '/measurements'
const SECTIONS = [
  { id: 'analyse', label: 'Analyse' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'method', label: 'How it works' },
] as const
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior

const current = (): Route => (location.pathname.replace(/\/+$/, '') === '/measurements' ? '/measurements' : '/')

export default function App() {
  const [route, setRoute] = useState<Route>(current)
  useEffect(() => {
    const onPop = () => setRoute(current())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    document.title = route === '/' ? 'HistoLens: breast biopsy image analysis' : 'HistoLens: classify from nucleus measurements'
  }, [route])

  // Header gains a rule once the page scrolls; the section in view is marked in the nav.
  const [scrolled, setScrolled] = useState(false)
  const [inView, setInView] = useState<string>('analyse')
  useEffect(() => {
    // Sections load at different times (the report fetches its data), so measure on every scroll rather than observe once.
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      if (route !== '/') return
      const line = window.innerHeight * 0.4
      let cur: string = SECTIONS[0].id
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id)
        if (el && el.getBoundingClientRect().top <= line) cur = sec.id
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = SECTIONS[SECTIONS.length - 1].id
      setInView(cur)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [route])

  const go = (to: Route, hash?: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    const scroll = () => {
      const el = hash ? document.getElementById(hash) : null
      if (el) el.scrollIntoView({ behavior: smooth(), block: 'start' })
      else window.scrollTo({ top: 0, behavior: smooth() })
      if (hash) history.replaceState(null, '', `${to}#${hash}`)
    }
    if (to !== route) {
      history.pushState(null, '', to); setRoute(to)
      // The target may render a moment later (the report waits for its data): wait up to 3 s for it.
      const t0 = performance.now()
      const wait = () => (!hash || document.getElementById(hash) || performance.now() - t0 > 3000 ? scroll() : setTimeout(wait, 50))
      requestAnimationFrame(wait)
    } else scroll()
  }

  return (
    <div className="page">
      <a className="skip" href="#main">Skip to content</a>
      <header className={`top${scrolled ? ' is-scrolled' : ''}`}>
        <div className="top-in">
          <a className="mark" href="/" onClick={go('/')} aria-label="HistoLens home">
            <img src="/favicon.svg" alt="" width="28" height="28" />
            <span>HistoLens</span>
          </a>
          <nav aria-label="Site" className="top-nav">
            {SECTIONS.map(sec => (
              <a key={sec.id} href={`/#${sec.id}`} onClick={go('/', sec.id)}
                className={route === '/' && inView === sec.id ? 'on' : undefined}
                aria-current={route === '/' && inView === sec.id ? 'location' : undefined}>{sec.label}</a>
            ))}
            <a href="/measurements" onClick={go('/measurements')} className={route === '/measurements' ? 'on' : undefined}
              aria-current={route === '/measurements' ? 'page' : undefined}>Measurements</a>
          </nav>
          <a className="gh" href={REPO} aria-label="Source code on GitHub" target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
            <span className="gh-text">GitHub</span>
          </a>
        </div>
      </header>

      <main id="main">
        {route === '/' ? (
          <>
            <Analyser />
            <ReportCard />
            <section className="method" id="method" aria-labelledby="method-h">
              <h2 id="method-h">How it was built</h2>
              <p>
                The model is an EfficientNet-B0 convolutional network, pretrained on everyday photographs and then fine-tuned on
                the BreakHis dataset: 7,909 H&amp;E stained breast biopsy images at 40×, 100×, 200× and 400× from 82 patients,
                covering four benign and four malignant tumour types. Training used random crops, flips, rotations and colour
                jitter so that it copes with different scanners and stains.
              </p>
              <p>
                To score a slide, the page resizes it, takes five overlapping crops and averages the model’s answers. The shading
                is a class activation map: the network’s own evidence for its top answer, projected back onto the image. The
                weights run in your browser through WebAssembly, so the image never leaves your device.
              </p>
              <p className="credit">
                Dataset: Spanhol, F., Oliveira, L. S., Petitjean, C. and Heutte, L., “A Dataset for Breast Cancer Histopathological
                Image Classification”, IEEE Transactions on Biomedical Engineering, 2016. Licensed under{' '}
                <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Sample
                images on this page are from that dataset, resized.
              </p>
            </section>
          </>
        ) : (
          <MeasurementsPage />
        )}
      </main>

      <footer className="foot">
        <div className="foot-brand">
          <a className="mark" href="/" onClick={go('/')}>
            <img src="/favicon.svg" alt="" width="26" height="26" />
            <span>HistoLens</span>
          </a>
          <p>Breast biopsy image analysis that runs on your device. A portfolio project for learning, not a medical device.</p>
        </div>
        <nav className="foot-col" aria-label="Product">
          <p>Product</p>
          <a href="/#analyse" onClick={go('/', 'analyse')}>Analyse a slide</a>
          <a href="/#accuracy" onClick={go('/', 'accuracy')}>Accuracy on new patients</a>
          <a href="/#method" onClick={go('/', 'method')}>How it works</a>
          <a href="/measurements" onClick={go('/measurements')}>Measurements tool</a>
        </nav>
        <nav className="foot-col" aria-label="Project">
          <p>Project</p>
          <a href={REPO} target="_blank" rel="noreferrer">Source code</a>
          <a href={`${REPO}/tree/main/docs`} target="_blank" rel="noreferrer">Documentation</a>
          <a href="https://web.inf.ufpr.br/vri/databases/breast-cancer-histopathological-database-breakhis/" target="_blank" rel="noreferrer">BreakHis dataset</a>
          <a href="https://github.com/SAAD-MOMIN-37" target="_blank" rel="noreferrer">Saad Momin</a>
        </nav>
        <div className="foot-note">
          <p>It cannot diagnose anyone. If you notice a lump or any change, see a doctor.</p>
          <a href="#main" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: smooth() }) }}>Back to top</a>
        </div>
      </footer>
    </div>
  )
}
