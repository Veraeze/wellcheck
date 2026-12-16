// Display text for the backend's issue codes: the rule letter from the
// specification (A to H) and a readable name. This is labelling only; the
// rules themselves live in server/src/validators.

export const RULES = [
  { id: 'A', code: 'MISSING_VALUE', name: 'Missing value', check: 'Every required field has a value', severity: 'error' },
  { id: 'B', code: 'DUPLICATE_TEST', name: 'Duplicate test', check: 'No two tests share a well_id and test_date', severity: 'error' },
  { id: 'C', code: 'INVALID_DATE', name: 'Invalid date', check: 'test_date is a real date in YYYY-MM-DD', severity: 'error' },
  { id: 'D', code: 'INVALID_NUMBER', name: 'Invalid number', check: 'Rates, choke and pressure are numbers', severity: 'error' },
  { id: 'E', code: 'NEGATIVE_RATE', name: 'Negative rate', check: 'Oil, water and gas rates are not negative', severity: 'error' },
  { id: 'F', code: 'NEGATIVE_PRESSURE', name: 'Negative pressure', check: 'Flowing pressure is not negative', severity: 'error' },
  { id: 'G', code: 'INVALID_CHOKE_SIZE', name: 'Invalid choke size', check: 'Choke size is greater than zero', severity: 'error' },
  { id: 'H', code: 'SUSPICIOUS_CHANGE', name: 'Suspicious change', check: 'Rates change by no more than 50% between tests of a well', severity: 'warning' },
]

export const RULES_BY_CODE = Object.fromEntries(RULES.map((rule) => [rule.code, rule]))
