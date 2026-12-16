// Talks to the WellCheck backend. Contains no validation rules: it only sends
// the file, returns results or saves the report, and turns failures into
// messages a user can act on.

// Short titles for the error codes the backend returns. The backend's own
// message is shown underneath, because it names the specific problem
// (for example which columns are missing).
const ERROR_TITLES = {
  NO_FILE: 'No file selected',
  INVALID_UPLOAD: 'Upload problem',
  EMPTY_FILE: 'Empty CSV file',
  NO_DATA_ROWS: 'No records found',
  FILE_TOO_LARGE: 'File too large',
  UNSUPPORTED_FILE_TYPE: 'Unsupported file type',
  MISSING_COLUMNS: 'Missing required columns',
  DUPLICATE_COLUMNS: 'Duplicate column names',
  INVALID_CSV_STRUCTURE: 'Invalid CSV structure',
  SERVER_ERROR: 'Processing failed',
}

// An error with a user-facing title and message.
export class ApiError extends Error {
  constructor(title, message) {
    super(message)
    this.name = 'ApiError'
    this.title = title
  }
}

// Sends one CSV file to POST /api/validate and returns the parsed results.
// Throws ApiError on any failure.
export async function validateFile(file) {
  const response = await postCsv('/api/validate', file)
  const body = await readJson(response)
  if (response.ok && body?.success) return body
  throw toApiError(body)
}

// Sends the same CSV file to POST /api/reports, which validates it again and
// returns the report as a CSV file, then saves it to the user's device.
// Throws ApiError on any failure.
export async function downloadReport(file) {
  const response = await postCsv('/api/reports', file)
  if (!response.ok) throw toApiError(await readJson(response))

  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition') ?? ''
  const match = /filename="?([^";]+)"?/.exec(disposition)
  saveFile(blob, match ? match[1] : 'wellcheck_report.csv')
}

async function postCsv(url, file) {
  const form = new FormData()
  form.append('file', file)
  try {
    return await fetch(url, { method: 'POST', body: form })
  } catch {
    throw new ApiError(
      'Server unreachable',
      'WellCheck could not reach its server. Check your connection and that the backend is running, then try again.',
    )
  }
}

async function readJson(response) {
  try {
    return await response.json()
  } catch {
    // Not JSON: for example the dev proxy's response when the backend is down.
    return null
  }
}

function toApiError(body) {
  if (body?.error) {
    const title = ERROR_TITLES[body.error.code] ?? 'Request failed'
    return new ApiError(title, body.error.message)
  }
  return new ApiError(
    'Processing failed',
    'The server could not process the file. Make sure the backend is running and try again.',
  )
}

// Triggers a browser download for data that is already in memory.
function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before releasing it.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
