import { useState } from 'react'
import AppHeader from './components/AppHeader.jsx'
import UploadPanel from './components/UploadPanel.jsx'
import EmptyState from './components/EmptyState.jsx'
import SummaryCards from './components/SummaryCards.jsx'
import FlaggedRecordsTable from './components/FlaggedRecordsTable.jsx'
import ErrorMessage from './components/ErrorMessage.jsx'
import { ApiError, downloadReport, validateFile } from './api/validationApi.js'
import './App.css'

// Screen flow: choose a file -> validate -> results.
// All validation happens on the backend; this component only holds state.
export default function App() {
  const [file, setFile] = useState(null)
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState(null) // { title, message }
  const [result, setResult] = useState(null) // response from /api/validate
  const [isDownloading, setIsDownloading] = useState(false)
  const [reportError, setReportError] = useState(null) // { title, message }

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

  // The report is built on the server from the same file, so the file the
  // user validated is sent again.
  async function handleDownload() {
    setIsDownloading(true)
    setReportError(null)
    try {
      await downloadReport(file)
    } catch (err) {
      setReportError(
        err instanceof ApiError
          ? { title: err.title, message: err.message }
          : { title: 'Something went wrong', message: 'Please try again.' },
      )
    } finally {
      setIsDownloading(false)
    }
  }

  function handleReset() {
    setFile(null)
    setError(null)
    setResult(null)
    setReportError(null)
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
              <div className="results-actions">
                <button type="button" className="btn btn-secondary" onClick={handleReset}>
                  Validate another file
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDownload}
                  disabled={isDownloading}
                >
                  {isDownloading && <span className="spinner" aria-hidden="true" />}
                  {isDownloading ? 'Preparing report…' : 'Download report'}
                </button>
              </div>
            </div>
            {reportError && (
              <ErrorMessage
                tag="Report not generated"
                title={reportError.title}
                message={reportError.message}
                onDismiss={() => setReportError(null)}
              />
            )}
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
