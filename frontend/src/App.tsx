import { useEffect, useState } from 'react'
import Analyser from './components/Analyser'
import ReportCard from './components/ReportCard'
import MeasurementsPage from './pages/Measurements'

const REPO = 'https://github.com/SAAD-MOMIN-37/Breast-Cancer-Prediction'
type Route = '/' | '/measurements'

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

  const go = (to: Route) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (to !== route) { history.pushState(null, '', to); setRoute(to); window.scrollTo(0, 0) }
  }

  return (
    <div className="page">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="mark" href="/" onClick={go('/')} aria-label="HistoLens home">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>HistoLens</span>
        </a>
        <nav aria-label="Site">
          <a href="/" onClick={go('/')} aria-current={route === '/' ? 'page' : undefined}>Slide images</a>
          <a href="/measurements" onClick={go('/measurements')} aria-current={route === '/measurements' ? 'page' : undefined}>Measurements</a>
          <a className="gh" href={REPO} aria-label="Source code on GitHub" target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
            <span className="gh-text">GitHub</span>
          </a>
        </nav>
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
        <span>Built by <a href="https://github.com/SAAD-MOMIN-37" target="_blank" rel="noreferrer">Saad Momin</a></span>
        <span>For learning only. It cannot diagnose anyone.</span>
      </footer>
    </div>
  )
}
