import { useEffect, useState } from 'react'

// Stage 1 only: confirm the frontend can reach the backend through the
// Vite dev proxy. This screen is replaced by the real upload workspace later.
function App() {
  const [health, setHealth] = useState({ state: 'loading' })

  useEffect(() => {
    fetch('/api/health')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then((data) => setHealth({ state: 'ok', data }))
      .catch(() => setHealth({ state: 'error' }))
  }, [])

  return (
    <main className="stage1">
      <h1>WellCheck</h1>
      <p className="subtitle">Well Test Data Quality Checker · v1.0</p>

      <section className={`status status-${health.state}`} aria-live="polite">
        {health.state === 'loading' && <p>Checking backend connection…</p>}
        {health.state === 'ok' && (
          <>
            <p><strong>Backend connected.</strong></p>
            <p>
              Service: {health.data.service} · Status: {health.data.status} ·
              Checked at: {health.data.timestamp}
            </p>
          </>
        )}
        {health.state === 'error' && (
          <p>
            <strong>Backend not reachable.</strong> Make sure the server is
            running on port 3001.
          </p>
        )}
      </section>
    </main>
  )
}

export default App
