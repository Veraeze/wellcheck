import { SeverityMarker } from './icons.jsx'
import './ErrorMessage.css'

// An alarm-style banner for a rejected file or a failed request.
// It only receives the plain-language title and message prepared by the API
// module, so stack traces can never be shown.
export default function ErrorMessage({ title, message, onDismiss, tag = 'File not processed' }) {
  return (
    <div className="error-banner" role="alert">
      <div className="error-banner-head">
        <SeverityMarker severity="error" />
        <span className="error-banner-tag">{tag}</span>
        {onDismiss && (
          <button type="button" className="error-banner-dismiss" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
      <p className="error-banner-title">{title}</p>
      <p className="error-banner-text">{message}</p>
    </div>
  )
}
