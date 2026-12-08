import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import './index.css'

// Escape closes whichever dialog or drawer is on top, by pressing its own close button,
// so every dialog keeps a single close path. Menus that handle Escape themselves stop it first.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  const layers = document.querySelectorAll<HTMLElement>('.modal-overlay, .modal-root')
  const top = layers[layers.length - 1]
  const close = top?.querySelector<HTMLButtonElement>('[data-close]')
  if (close) {
    event.preventDefault()
    close.click()
  }
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
