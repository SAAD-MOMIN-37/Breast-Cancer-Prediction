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

  type L = { label: string; to?: Route; hash?: string; href?: string }
  const FOOT_USE: L[] = [
    { label: 'Analyse a slide', to: '/', hash: 'analyse' },
    { label: 'Try a sample slide', to: '/', hash: 'samples' },
    { label: 'Measurements tool', to: '/measurements' },
  ]
  const FOOT_LEARN: L[] = [
    { label: 'How often it is right', to: '/', hash: 'accuracy' },
    { label: 'How it works', to: '/', hash: 'method' },
    { label: 'Why it refuses photos', href: `${REPO}/blob/main/docs/SAFETY.md` },
    { label: 'Model details', href: `${REPO}/blob/main/docs/MODEL.md` },
  ]
  const FOOT_PROJECT: L[] = [
    { label: 'Source code', href: REPO },
    { label: 'Documentation', href: `${REPO}/tree/main/docs` },
    { label: 'BreakHis dataset', href: 'https://web.inf.ufpr.br/vri/databases/breast-cancer-histopathological-database-breakhis/' },
    { label: 'Built by Saad Momin', href: 'https://github.com/SAAD-MOMIN-37' },
  ]
  const FootLink = ({ label, to, hash, href }: L) => {
    if (href) return <a href={href} target="_blank" rel="noreferrer">{label}<span className="ext" aria-hidden="true"> ↗</span><span className="sr"> (opens in a new tab)</span></a>
    const here = to === route && (to === '/measurements' || hash === inView)
    return <a href={hash ? `${to}#${hash}` : to} onClick={go(to!, hash)} className={here ? 'on' : undefined} aria-current={here ? 'location' : undefined}>{label}</a>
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
              <h2 id="method-h">How it works</h2>
              <p className="method-lede">Three steps, all of them inside your browser.</p>
              <ol className="steps">
                <li>
                  <h3>It learned from 7,909 lab images</h3>
                  <p>
                    The model is a neural network, a program that learns from examples. It first learned to see shapes in millions of
                    everyday photos. Then it studied 7,909 microscope images of breast tissue from 82 people, each labelled with one of
                    eight tumour types: four that are not cancer and four that are. The images were flipped, turned and recoloured while
                    it learned, so it would not rely on one lab's colours.
                  </p>
                </li>
                <li>
                  <h3>It reads your image in five pieces</h3>
                  <p>
                    Your image is shrunk and five overlapping squares are cut from it: the middle and the four corners. The model reads
                    each square on its own and the five answers are averaged into one.
                  </p>
                </li>
                <li>
                  <h3>It shows what it looked at</h3>
                  <p>
                    The shading marks the parts of the image that pushed the model towards its answer. Brighter means more influence.
                    This is the model's own evidence, not a doctor's marking.
                  </p>
                </li>
              </ol>
              <p className="method-private">
                <strong>Your image stays on your device.</strong> The model is downloaded once and runs in your browser, so nothing you
                choose is ever sent anywhere.
              </p>
              <p className="credit">
                Images from the BreakHis dataset: Spanhol, F., Oliveira, L. S., Petitjean, C. and Heutte, L., “A Dataset for Breast
                Cancer Histopathological Image Classification”, IEEE Transactions on Biomedical Engineering, 2016, licensed under{' '}
                <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. The sample images
                on this page are resized from it. Technical details are in the{' '}
                <a href={`${REPO}/tree/main/docs`} target="_blank" rel="noreferrer">project documentation</a>.
              </p>
            </section>
          </>
        ) : (
          <MeasurementsPage />
        )}
      </main>

      <footer className="foot">
        <div className="foot-top">
          <div className="foot-brand">
            <a className="mark" href="/" onClick={go('/')}>
              <img src="/favicon.svg" alt="" width="26" height="26" />
              <span>HistoLens</span>
            </a>
            <p>See where an AI looks when it reads a breast biopsy slide. Free, private, and the code is public.</p>
          </div>
          <div className="foot-cta">
            <a className="foot-btn" href="/#analyse" onClick={go('/', 'analyse')}>Analyse a slide</a>
            <a className="foot-btn ghost" href="/#samples" onClick={go('/', 'samples')}>Try a sample</a>
          </div>
        </div>
        <div className="foot-cols">
          <nav className="foot-col" aria-label="Use HistoLens">
            <p>Use it</p>
            {FOOT_USE.map(l => <FootLink key={l.label} {...l} />)}
          </nav>
          <nav className="foot-col" aria-label="Understand the results">
            <p>Understand it</p>
            {FOOT_LEARN.map(l => <FootLink key={l.label} {...l} />)}
          </nav>
          <nav className="foot-col" aria-label="The project">
            <p>Project</p>
            {FOOT_PROJECT.map(l => <FootLink key={l.label} {...l} />)}
          </nav>
        </div>
        <div className="foot-note">
          <p>© {new Date().getFullYear()} Saad Momin. For learning only: it cannot diagnose anyone. If you notice a lump or any change, see a doctor.</p>
          <button type="button" className="foot-top-btn" onClick={() => window.scrollTo({ top: 0, behavior: smooth() })}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Back to top
          </button>
        </div>
      </footer>
    </div>
  )
}
