// Central place for the input schema and the validation settings.

export const REQUIRED_COLUMNS = [
  'well_id',
  'test_date',
  'oil_rate',
  'water_rate',
  'gas_rate',
  'choke_size',
  'flowing_pressure',
]

// Production rates, checked for negative values and for large changes.
export const RATE_FIELDS = ['oil_rate', 'water_rate', 'gas_rate']

// Every column that must contain a number.
export const NUMERIC_FIELDS = [...RATE_FIELDS, 'choke_size', 'flowing_pressure']

// Screening assumption, not an engineering standard: a rate that changes by
// MORE than this fraction (0.5 = 50%) from the previous valid test of the same
// well raises a warning.
export const PRODUCTION_CHANGE_THRESHOLD = 0.5
