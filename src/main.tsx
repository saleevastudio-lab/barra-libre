import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.tsx'

// Elimina las credenciales guardadas por las versiones anteriores.
try {
  localStorage.removeItem('consumiciones.settings.v1')
} catch {
  // El navegador puede bloquear el almacenamiento.
}

// Registro del service worker (PWA)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* sin SW la app sigue funcionando */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
