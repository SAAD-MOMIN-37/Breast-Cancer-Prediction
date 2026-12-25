import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans/700.css'
import App from './App'
import { TooltipProvider } from '@/components/ui/tooltip'
import './tailwind.css'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><TooltipProvider delayDuration={150}>
      <App />
    </TooltipProvider></React.StrictMode>)
