import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/jost/200'
import '@fontsource/jost/400'
import '@fontsource/atkinson-hyperlegible/400'
import '@fontsource/atkinson-hyperlegible/700'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
