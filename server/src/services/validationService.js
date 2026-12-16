import { PRODUCTION_CHANGE_THRESHOLD } from '../config/validationConfig.js'
import { HttpError } from '../utils/httpError.js'
import { assertCsvFile, parseWellTestCsv } from './csvService.js'
import { checkRequiredFields } from '../validators/requiredFields.js'
import { checkTestDate } from '../validators/dateChecks.js'
import { checkNumericFields } from '../validators/numericChecks.js'
import { checkDuplicates } from '../validators/duplicateChecks.js'
import { checkProductionChanges } from '../validators/productionChanges.js'

// Full pipeline for an uploaded file: check it is a CSV, parse it, validate.
// Used by both POST /api/validate and POST /api/reports.
export function validateCsvFile(file) {
  if (!file) {
    throw new HttpError(400, 'NO_FILE', 'Choose a CSV file to upload.')
  }
  assertCsvFile(file)
  const { columns, records } = parseWellTestCsv(file.buffer)
  const { summary, records: results } = validateRecords(records)
  return { columns, summary, records: results }
}

// Runs every validation rule on every record and builds the summary.
// Input: records from parseWellTestCsv ({ rowNumber, values }).
// The original values are passed through unchanged.
export function validateRecords(records, { threshold = PRODUCTION_CHANGE_THRESHOLD } = {}) {
  // Rules A, C, D to G: checks that only need the record itself.
  // All checks run; a record is never abandoned after its first issue.
  const issuesByIndex = records.map(({ values }) => [
    ...checkRequiredFields(values),
    ...checkTestDate(values),
    ...checkNumericFields(values),
  ])

  // Rule B: checks across records.
  const duplicates = checkDuplicates(records)
  for (const [index, issue] of duplicates) issuesByIndex[index].push(issue)

  // Rule H: compares each well's tests over time. Duplicates are left out.
  const changes = checkProductionChanges(records, {
    threshold,
    excludedIndexes: new Set(duplicates.keys()),
  })
  for (const [index, warnings] of changes) issuesByIndex[index].push(...warnings)

  const results = records.map(({ rowNumber, values }, index) => {
    const issues = issuesByIndex[index]
    return { rowNumber, values, status: classifyRecord(issues), issues }
  })

  return { summary: summarize(results), records: results }
}

// Any error -> INVALID. Warnings only -> WARNING. No issues -> VALID.
export function classifyRecord(issues) {
  if (issues.some((issue) => issue.severity === 'error')) return 'INVALID'
  if (issues.length > 0) return 'WARNING'
  return 'VALID'
}

// Record counts and issue counts are separate: one record can have many issues.
function summarize(results) {
  const summary = {
    totalRecords: results.length,
    validRecords: 0,
    invalidRecords: 0,
    warningRecords: 0,
    totalErrors: 0,
    totalWarnings: 0,
  }

  for (const { status, issues } of results) {
    if (status === 'VALID') summary.validRecords += 1
    if (status === 'INVALID') summary.invalidRecords += 1
    if (status === 'WARNING') summary.warningRecords += 1

    for (const issue of issues) {
      if (issue.severity === 'error') summary.totalErrors += 1
      else summary.totalWarnings += 1
    }
  }

  return summary
}
