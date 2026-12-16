import { RATE_FIELDS } from '../config/validationConfig.js'
import { isBlank } from './requiredFields.js'
import { parseTestDate } from './dateChecks.js'
import { parseNumber } from './numericChecks.js'

// Rule H: warn when a production rate changes by more than the threshold
// compared with the previous valid value of the SAME rate for the SAME well.
//
// - Records are grouped by well and sorted by test_date; file order is ignored.
// - Records without a well_id or a valid date cannot be placed in time, and
//   duplicate records have no single order, so they are left out.
// - For each rate, "previous valid value" is the last earlier test where that
//   rate was a valid, non-negative number. A bad value is skipped, not used
//   as a baseline.
//
// Returns a Map: record index -> array of warning issues.
export function checkProductionChanges(records, { threshold, excludedIndexes = new Set() }) {
  const wells = new Map()

  records.forEach((record, index) => {
    if (excludedIndexes.has(index)) return
    const { well_id: wellId, test_date: testDate } = record.values
    const date = parseTestDate(testDate)
    if (isBlank(wellId) || date === null) return

    const key = String(wellId).trim()
    if (!wells.has(key)) wells.set(key, [])
    wells.get(key).push({ index, date })
  })

  const issues = new Map()
  const addIssue = (index, issue) => {
    if (!issues.has(index)) issues.set(index, [])
    issues.get(index).push(issue)
  }

  for (const tests of wells.values()) {
    tests.sort((a, b) => a.date.localeCompare(b.date))

    for (const field of RATE_FIELDS) {
      let previous = null // { value, raw, date }

      for (const { index, date } of tests) {
        const raw = records[index].values[field]
        const value = parseNumber(raw)
        if (value === null || value < 0) continue // not a valid measurement

        if (previous !== null) {
          const issue = compare(field, previous, { value, raw: String(raw).trim() }, threshold)
          if (issue) addIssue(index, issue)
        }
        previous = { value, raw: String(raw).trim(), date }
      }
    }
  }

  return issues
}

function compare(field, previous, current, threshold) {
  const thresholdText = formatPercent(threshold)

  // A percentage change from zero cannot be calculated.
  if (previous.value === 0) {
    if (current.value === 0) return null
    return {
      code: 'SUSPICIOUS_CHANGE',
      field,
      severity: 'warning',
      message:
        `${field} rose from 0 (on ${previous.date}) to ${current.raw}. ` +
        'A percentage change from zero cannot be calculated, so this is flagged for review.',
    }
  }

  const change = Math.abs(current.value - previous.value) / previous.value
  if (change <= threshold) return null

  const direction = current.value > previous.value ? 'increased' : 'decreased'
  return {
    code: 'SUSPICIOUS_CHANGE',
    field,
    severity: 'warning',
    message:
      `${field} ${direction} by ${formatPercent(change)} ` +
      `(from ${previous.raw} on ${previous.date} to ${current.raw}), ` +
      `above the ${thresholdText} screening threshold.`,
  }
}

// 0.5 -> "50%", 0.6234 -> "62.3%"
function formatPercent(fraction) {
  return `${Number((fraction * 100).toFixed(1))}%`
}
