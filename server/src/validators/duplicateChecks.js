import { isBlank } from './requiredFields.js'

// Rule B: records with the same well_id and test_date are duplicates.
// Every record in a duplicate group is flagged, because WellCheck does not
// guess which copy is correct.
// Returns a Map: record index -> duplicate issue.
export function checkDuplicates(records) {
  const groups = new Map()

  records.forEach((record, index) => {
    const { well_id: wellId, test_date: testDate } = record.values
    // Records missing either value are reported as missing, not as duplicates.
    if (isBlank(wellId) || isBlank(testDate)) return

    const key = `${String(wellId).trim()}|${String(testDate).trim()}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(index)
  })

  const issues = new Map()

  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue

    for (const index of indexes) {
      const otherRows = indexes
        .filter((other) => other !== index)
        .map((other) => records[other].rowNumber)
      const { well_id: wellId, test_date: testDate } = records[index].values

      issues.set(index, {
        code: 'DUPLICATE_TEST',
        field: 'well_id, test_date',
        severity: 'error',
        message:
          `Duplicate well test: row ${otherRows.join(', ')} has the same ` +
          `well_id (${String(wellId).trim()}) and test_date (${String(testDate).trim()}).`,
      })
    }
  }

  return issues
}
