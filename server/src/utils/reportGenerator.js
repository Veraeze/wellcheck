import { looksNumeric } from '../validators/numericChecks.js'

// Columns added after the original columns in the report.
export const REPORT_COLUMNS = [
  'source_row',
  'validation_status',
  'issue_codes',
  'issue_descriptions',
  'issue_severities',
]

// When a record has several issues they share one cell, in the same order in
// the codes, descriptions and severities columns.
export const ISSUE_SEPARATOR = ' | '

// Builds the CSV report: one row per original record, in file order, with
// every original column exactly as uploaded, followed by REPORT_COLUMNS.
// columns: the original header; records: results from validateRecords.
export function generateReport(columns, records) {
  const header = [...columns, ...REPORT_COLUMNS]
  const lines = [header.map(escapeCsvValue).join(',')]

  for (const record of records) {
    const original = columns.map((column) => record.values[column] ?? '')
    const added = [
      record.rowNumber,
      record.status,
      record.issues.map((issue) => issue.code).join(ISSUE_SEPARATOR),
      record.issues.map((issue) => issue.message).join(ISSUE_SEPARATOR),
      record.issues.map((issue) => issue.severity).join(ISSUE_SEPARATOR),
    ]
    lines.push([...original, ...added].map(escapeCsvValue).join(','))
  }

  // The byte-order mark makes Excel read the file as UTF-8.
  // CRLF line endings follow the CSV standard (RFC 4180).
  return '﻿' + lines.join('\r\n') + '\r\n'
}

// Formats one value for a CSV cell.
// A value is wrapped in double quotes when it contains a comma, quote or line
// break, or starts/ends with a space, so it reads back exactly as it was.
export function escapeCsvValue(value) {
  const text = guardFormula(String(value ?? ''))
  if (/[",\r\n]/.test(text) || /^\s|\s$/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

// CSV injection guard: spreadsheet programs run a cell that starts with
// = + - @ (or a tab/carriage return) as a formula. Such text gets a leading
// apostrophe so it is shown as text. Anything written as a number, like -15,
// is left alone (even if it is too large to be valid), so measurements are
// never altered.
function guardFormula(text) {
  if (/^[=+\-@\t\r]/.test(text) && !looksNumeric(text)) {
    return `'${text}`
  }
  return text
}
