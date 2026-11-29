import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { installPageGuard } from './components/app/pageGuard'
import { installSelectCopy } from './components/app/selectCopy'
import { installTextWrap } from './components/app/textWrap'
import { installCatchers } from './components/report/catchers'
import { PageBoundary } from './components/report/PageBoundary'
import './index.css'

installCatchers()
installSelectCopy()
installPageGuard()
installTextWrap()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PageBoundary whole><App /></PageBoundary>
  </StrictMode>,
)
