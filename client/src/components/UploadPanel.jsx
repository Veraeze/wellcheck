import { useRef, useState } from 'react'
import { MAX_FILE_SIZE_BYTES, REQUIRED_COLUMNS } from '../config.js'
import ErrorMessage from './ErrorMessage.jsx'
import SectionLabel from './SectionLabel.jsx'
import { FileIcon, UploadIcon } from './icons.jsx'
import './UploadPanel.css'

// Quick checks on the chosen file so the user gets instant feedback.
// The backend repeats these checks and has the final say.
function findFileProblem(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    return {
      title: 'Unsupported file type',
      message: `"${file.name}" is not a CSV file. Choose a file ending in .csv.`,
    }
  }
  if (file.size === 0) {
    return { title: 'Empty CSV file', message: `"${file.name}" is empty.` }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      title: 'File too large',
      message: `"${file.name}" is ${formatSize(file.size)}. The upload limit is 5 MB.`,
    }
  }
  return null
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function UploadPanel({
  file,
  isValidating,
  error,
  onSelect,
  onReject,
  onDismissError,
  onValidate,
}) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)

  function handleFiles(fileList) {
    if (!fileList || fileList.length === 0) return
    if (fileList.length > 1) {
      onReject({ title: 'One file at a time', message: 'Upload a single CSV file.' })
      return
    }
    const chosen = fileList[0]
    const problem = findFileProblem(chosen)
    if (problem) onReject(problem)
    else onSelect(chosen)
  }

  function handleInputChange(event) {
    handleFiles(event.target.files)
    // Reset so choosing the same file again still triggers a change.
    event.target.value = ''
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    if (!isValidating) handleFiles(event.dataTransfer.files)
  }

  function handleDragOver(event) {
    event.preventDefault()
    if (!isDragging) setIsDragging(true)
  }

  return (
    <section className="upload-panel panel" aria-labelledby="upload-heading">
      <SectionLabel id="upload-heading">
        Load file
      </SectionLabel>

      <div
        className={`dropzone${isDragging ? ' is-dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <UploadIcon className="dropzone-icon" />
        <p className="dropzone-text">
          <span className="dropzone-text-drag">Drop a well test CSV here</span>
          <span className="dropzone-text-touch">Choose a well test CSV</span>
        </p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => inputRef.current?.click()}
          disabled={isValidating}
        >
          Browse files
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="visually-hidden"
          tabIndex={-1}
          onChange={handleInputChange}
          aria-label="Choose a CSV file"
        />
        <dl className="dropzone-spec">
          <div>
            <dt>Format</dt>
            <dd>.csv</dd>
          </div>
          <div>
            <dt>Max</dt>
            <dd>5 MB</dd>
          </div>
          <div>
            <dt>Files</dt>
            <dd>1</dd>
          </div>
        </dl>
      </div>

      <div className={`file-readout${file ? ' is-loaded' : ''}`} aria-live="polite">
        <FileIcon className="file-readout-icon" />
        <div className="file-readout-details">
          <span className="file-readout-name">{file ? file.name : 'No file loaded'}</span>
          <span className="file-readout-size">{file ? formatSize(file.size) : '—'}</span>
        </div>
        <span className="file-readout-state">{file ? 'Ready' : 'Empty'}</span>
      </div>

      {error && (
        <ErrorMessage title={error.title} message={error.message} onDismiss={onDismissError} />
      )}

      <SectionLabel as="h3">
        Run checks
      </SectionLabel>

      <button
        type="button"
        className="btn btn-primary upload-validate"
        onClick={onValidate}
        disabled={!file || isValidating}
      >
        {isValidating && <span className="spinner" aria-hidden="true" />}
        {isValidating ? 'Validating…' : 'Validate file'}
      </button>

      <details className="schema">
        <summary>Required columns</summary>
        <p className="schema-note">Exact, case-sensitive names. Extra columns are kept but not checked.</p>
        <table className="schema-table">
          <tbody>
            {REQUIRED_COLUMNS.map((column) => (
              <tr key={column.name}>
                <td>
                  <code>{column.name}</code>
                </td>
                <td>{column.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
