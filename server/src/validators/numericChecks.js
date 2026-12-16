import { NUMERIC_FIELDS, RATE_FIELDS } from '../config/validationConfig.js'
import { isBlank } from './requiredFields.js'

// Plain decimal numbers only: 450, 450.5, -3, +2, .5
// Rejects thousands separators (1,200), units (32in), Infinity, hex, etc.
const NUMBER_PATTERN = /^[+-]?(\d+(\.\d*)?|\.\d+)$/

// True when the text is written like a plain decimal number, whatever its size.
export function looksNumeric(value) {
  return NUMBER_PATTERN.test(String(value).trim())
}

// Returns the value as a number, or null if it is blank or not a valid number.
// A digit string too long for JavaScript (hundreds of digits) matches the
// pattern but converts to Infinity, so non-finite results are rejected too.
export function parseNumber(value) {
  if (isBlank(value) || !looksNumeric(value)) return null
  const number = Number(String(value).trim())
  return Number.isFinite(number) ? number : null
}

// Rules D to G. A missing value is reported by checkRequiredFields, not here,
// so one empty cell is never counted twice.
export function checkNumericFields(values) {
  const issues = []

  for (const field of NUMERIC_FIELDS) {
    const raw = values[field]
    if (isBlank(raw)) continue

    const number = parseNumber(raw)

    // Rule D: must be a number.
    if (number === null) {
      issues.push({
        code: 'INVALID_NUMBER',
        field,
        severity: 'error',
        message: `${field} "${raw}" is not a valid number.`,
      })
      continue
    }

    // Rule E: production rates cannot be negative. Zero is allowed.
    if (RATE_FIELDS.includes(field) && number < 0) {
      issues.push({
        code: 'NEGATIVE_RATE',
        field,
        severity: 'error',
        message: `${field} is negative (${raw}). Production rates cannot be below zero.`,
      })
    }

    // Rule F: flowing pressure cannot be negative. Zero is allowed.
    if (field === 'flowing_pressure' && number < 0) {
      issues.push({
        code: 'NEGATIVE_PRESSURE',
        field,
        severity: 'error',
        message: `flowing_pressure is negative (${raw}).`,
      })
    }

    // Rule G: choke size must be greater than zero.
    if (field === 'choke_size' && number <= 0) {
      issues.push({
        code: 'INVALID_CHOKE_SIZE',
        field,
        severity: 'error',
        message: `choke_size must be greater than zero (got ${raw}).`,
      })
    }
  }

  return issues
}
