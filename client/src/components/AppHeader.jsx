import { useEffect, useState } from 'react'
import { LogoMark } from './icons.jsx'
import './AppHeader.css'

const HEALTH_CHECK_INTERVAL_MS = 15000

// Title bar with a live backend status indicator. It calls GET /api/health
// when the page loads and then every 15 seconds, so the lamp follows the
// backend if it stops or restarts.
export default function AppHeader() {
  const [apiStatus, setApiStatus] = useState('checking') // checking | online | offline

  useEffect(() => {
    let cancelled = false
    const check = () =>
      fetch('/api/health')
        .then((response) => (response.ok ? response.json() : Promise.reject()))
        .then((body) => !cancelled && setApiStatus(body.status === 'ok' ? 'online' : 'offline'))
        .catch(() => !cancelled && setApiStatus('offline'))

    check()
    const timer = setInterval(check, HEALTH_CHECK_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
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
