import { useEffect, useState } from 'react'
import { LogoMark } from './icons.jsx'
import './AppHeader.css'

// Title bar with a live backend status indicator (uses GET /api/health).
export default function AppHeader() {
  const [apiStatus, setApiStatus] = useState('checking') // checking | online | offline

  useEffect(() => {
    let cancelled = false
    fetch('/api/health')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((body) => !cancelled && setApiStatus(body.status === 'ok' ? 'online' : 'offline'))
      .catch(() => !cancelled && setApiStatus('offline'))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <LogoMark />
        <div className="app-header-titles">
          <span className="app-header-name">WellCheck</span>
          <span className="app-header-subtitle">Well Test Data Quality Checker</span>
        </div>
        <div className="app-header-meta">
          <span className={`api-status api-status-${apiStatus}`} role="status">
            <span className="api-status-lamp" aria-hidden="true" />
            <span className="api-status-label">API</span>
            <span className="api-status-value">{apiStatus}</span>
          </span>
          <span className="app-header-version">v1.0</span>
        </div>
      </div>
    </header>
  )
}
