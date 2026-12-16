import { useState } from 'react'
import AppHeader from './components/AppHeader.jsx'
import UploadPanel from './components/UploadPanel.jsx'
import EmptyState from './components/EmptyState.jsx'
import SummaryCards from './components/SummaryCards.jsx'
import FlaggedRecordsTable from './components/FlaggedRecordsTable.jsx'
import { ApiError, validateFile } from './api/validationApi.js'
import './App.css'

// Screen flow: choose a file -> validate -> results.
// All validation happens on the backend; this component only holds state.
export default function App() {
  const [file, setFile] = useState(null)
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState(null) // { title, message }
  const [result, setResult] = useState(null) // response from /api/validate

  function handleSelect(chosenFile) {
    setFile(chosenFile)
    setError(null)
  }

  function handleReject(problem) {
    setFile(null)
    setError(problem)
  }

  async function handleValidate() {
    if (!file) return
    setIsValidating(true)
    setError(null)
    try {
      setResult(await validateFile(file))
    } catch (err) {
      setError(
        err instanceof ApiError
          ? { title: err.title, message: err.message }
          : { title: 'Something went wrong', message: 'Please try again.' },
      )
    } finally {
      setIsValidating(false)
    }
  }

  function handleReset() {
    setFile(null)
    setError(null)
    setResult(null)
  }

  return (
    <div className="app">
      <AppHeader />

      <main className="workspace">
        {result ? (
          <div className="results">
            <div className="results-header">
              <div className="results-heading">
                <h1>Validation results</h1>
                <p className="results-file">
                  <span className="results-file-label">File</span> {result.filename}
                </p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                Validate another file
              </button>
            </div>
            <SummaryCards result={result} />
            <FlaggedRecordsTable records={result.records} />
          </div>
        ) : (
          <div className="start-layout">
            <h1 className="visually-hidden">WellCheck</h1>
            <UploadPanel
              file={file}
              isValidating={isValidating}
              error={error}
              onSelect={handleSelect}
              onReject={handleReject}
              onDismissError={() => setError(null)}
              onValidate={handleValidate}
            />
            <EmptyState />
          </div>
        )}
      </main>
    </div>
  )
}
