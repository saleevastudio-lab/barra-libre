import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { fetchEtimosSession, insideEtimos } from './lib/etimos'
import { setEtimosSession } from './lib/store'

// Elimina las credenciales guardadas por las versiones anteriores.
try {
  if (!insideEtimos) localStorage.removeItem('consumiciones.settings.v1')
} catch {
  // El navegador puede bloquear el almacenamiento.
}

// Registro del service worker (PWA)
if (!insideEtimos && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* sin SW la app sigue funcionando */
    })
  })
}

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  )
}

if (insideEtimos) {
  fetchEtimosSession().then(user => {
    setEtimosSession(user)
    render()
  }).catch((error: Error) => {
    document.getElementById('root')!.textContent = error.message
  })
} else {
  render()
}
