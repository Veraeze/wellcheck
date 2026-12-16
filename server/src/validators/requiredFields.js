import { REQUIRED_COLUMNS } from '../config/validationConfig.js'

// A value counts as missing when it is absent, empty or only spaces.
export function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === ''
}

// Rule A: every required column must have a value.
export function checkRequiredFields(values) {
  return REQUIRED_COLUMNS.filter((field) => isBlank(values[field])).map((field) => ({
    code: 'MISSING_VALUE',
    field,
    severity: 'error',
    message: `${field} is missing.`,
  }))
}
