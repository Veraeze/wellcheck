import { HttpError } from '../utils/httpError.js'
import { assertCsvFile, parseWellTestCsv } from '../services/csvService.js'

// POST /api/validate
// Stage 2: checks and parses the uploaded CSV. The validation rules are
// applied in Stage 3; for now the parsed records are returned as they are.
export function validateCsv(req, res) {
  if (!req.file) {
    throw new HttpError(400, 'NO_FILE', 'Choose a CSV file to upload.')
  }

  assertCsvFile(req.file)
  const { columns, records } = parseWellTestCsv(req.file.buffer)

  res.status(200).json({
    success: true,
    filename: req.file.originalname,
    totalRecords: records.length,
    columns,
    records,
  })
}
