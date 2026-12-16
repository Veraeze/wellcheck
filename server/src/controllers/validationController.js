import { validateCsvFile } from '../services/validationService.js'
import { PRODUCTION_CHANGE_THRESHOLD } from '../config/validationConfig.js'

// POST /api/validate
// Checks the uploaded file, parses it, applies the validation rules and
// returns the summary plus every record with its status and issues.
export function validateCsv(req, res) {
  const { columns, summary, records } = validateCsvFile(req.file)

  res.status(200).json({
    success: true,
    filename: req.file.originalname,
    ...summary,
    productionChangeThreshold: PRODUCTION_CHANGE_THRESHOLD,
    columns,
    records,
  })
}
