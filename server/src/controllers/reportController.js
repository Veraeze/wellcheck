import { validateCsvFile } from '../services/validationService.js'
import { generateReport } from '../utils/reportGenerator.js'

// POST /api/reports
// Receives the same CSV file as /api/validate, validates it again and returns
// the report as a CSV download. Nothing is stored between requests, so the
// report is always built from the original file.
export function createReport(req, res) {
  const { columns, records } = validateCsvFile(req.file)
  const csv = generateReport(columns, records)

  res.attachment(reportFilename(req.file.originalname))
  res.type('text/csv; charset=utf-8')
  res.status(200).send(csv)
}

// "well tests.csv" -> "well_tests_wellcheck_report.csv"
// Only letters, digits, - and _ are kept, so the name is safe in a header and
// on any file system.
export function reportFilename(originalName) {
  const base = originalName
    .replace(/\.csv$/i, '')
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return `${base || 'well_tests'}_wellcheck_report.csv`
}
