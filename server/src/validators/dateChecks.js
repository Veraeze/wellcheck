import { isBlank } from './requiredFields.js'

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

// Returns the date as a 'YYYY-MM-DD' string if it is a real calendar date in
// that format, otherwise null. 'YYYY-MM-DD' strings sort chronologically, so
// the result can be compared directly.
export function parseTestDate(value) {
  if (isBlank(value)) return null
  const text = String(value).trim()
  const match = DATE_PATTERN.exec(text)
  if (!match) return null

  const [year, month, day] = match.slice(1).map(Number)
  // Build the date in UTC and check nothing rolled over: JavaScript turns
  // 2026-02-30 into 2026-03-02, which must be rejected.
  const date = new Date(Date.UTC(year, month - 1, day))
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day

  return isRealDate ? text : null
}

// Rule C: test_date must be a valid YYYY-MM-DD date.
// A missing date is reported by checkRequiredFields, not here.
export function checkTestDate(values) {
  const raw = values.test_date
  if (isBlank(raw) || parseTestDate(raw) !== null) return []

  return [
    {
      code: 'INVALID_DATE',
      field: 'test_date',
      severity: 'error',
      message: `test_date "${raw}" is not a valid date in YYYY-MM-DD format.`,
    },
  ]
}
