// Display-only constants for the upload screen. The backend enforces the real
// limits and schema (server/src/config/validationConfig.js); these values are
// only used to describe the input and to give instant feedback before upload.

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

export const REQUIRED_COLUMNS = [
  { name: 'well_id', unit: 'text' },
  { name: 'test_date', unit: 'YYYY-MM-DD' },
  { name: 'oil_rate', unit: 'STB/day' },
  { name: 'water_rate', unit: 'STB/day' },
  { name: 'gas_rate', unit: 'scf/day' },
  { name: 'choke_size', unit: 'inches' },
  { name: 'flowing_pressure', unit: 'psi' },
]
