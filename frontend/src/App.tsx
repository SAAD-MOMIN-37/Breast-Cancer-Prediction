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
    document.title = route === '/' ? 'Nucleus: breast biopsy image analysis' : 'Nucleus: classify from nucleus measurements'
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
        <a className="mark" href="/" onClick={go('/')}>Nucleus</a>
        <nav aria-label="Site">
          <a href="/" onClick={go('/')} aria-current={route === '/' ? 'page' : undefined}>Slide images</a>
          <a href="/measurements" onClick={go('/measurements')} aria-current={route === '/measurements' ? 'page' : undefined}>Measurements</a>
          <a href={REPO} target="_blank" rel="noreferrer">Code</a>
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
