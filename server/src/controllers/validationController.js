import { HttpError } from '../utils/httpError.js'
import { assertCsvFile, parseWellTestCsv } from '../services/csvService.js'
import { validateRecords } from '../services/validationService.js'
import { PRODUCTION_CHANGE_THRESHOLD } from '../config/validationConfig.js'

// POST /api/validate
// Checks the uploaded file, parses it, applies the validation rules and
// returns the summary plus every record with its status and issues.
export function validateCsv(req, res) {
  if (!req.file) {
    throw new HttpError(400, 'NO_FILE', 'Choose a CSV file to upload.')
  }

  assertCsvFile(req.file)
  const { columns, records } = parseWellTestCsv(req.file.buffer)
  const { summary, records: results } = validateRecords(records)

  res.status(200).json({
    success: true,
    filename: req.file.originalname,
    ...summary,
    productionChangeThreshold: PRODUCTION_CHANGE_THRESHOLD,
    columns,
    records: results,
  })
}
