import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { BackendStopped } from './components/app/BackendStopped'
import { installPageGuard } from './components/app/pageGuard'
import { installSelectCopy } from './components/app/selectCopy'
import { installTextWrap } from './components/app/textWrap'
import { installCatchers } from './components/report/catchers'
import { PageBoundary } from './components/report/PageBoundary'
import { PartBoundary } from './components/report/PartBoundary'
import './index.css'

installCatchers()
installSelectCopy()
installPageGuard()
installTextWrap()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PageBoundary whole><App /></PageBoundary>
    {/* over every screen, and outside the app's own boundary: it must show even when the app's screens fail */}
    <PartBoundary name="backend stopped banner" className="fixed inset-x-0 top-0 z-[100] bg-bad-bg p-2">
      <BackendStopped /></PartBoundary>
  </StrictMode>,
)
