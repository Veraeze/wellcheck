// Talks to the WellCheck backend. Contains no validation rules: it only sends
// the file and turns failures into messages a user can act on.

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
  const form = new FormData()
  form.append('file', file)

  let response
  try {
    response = await fetch('/api/validate', { method: 'POST', body: form })
  } catch {
    throw new ApiError(
      'Server unreachable',
      'WellCheck could not reach its server. Check your connection and that the backend is running, then try again.',
    )
  }

  let body = null
  try {
    body = await response.json()
  } catch {
    // Not JSON: for example the dev proxy's response when the backend is down.
  }

  if (response.ok && body?.success) return body

  if (body?.error) {
    const title = ERROR_TITLES[body.error.code] ?? 'Validation failed'
    throw new ApiError(title, body.error.message)
  }

  throw new ApiError(
    'Processing failed',
    'The server could not process the file. Make sure the backend is running and try again.',
  )
}
