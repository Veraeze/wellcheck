import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { parseWellTestCsv } from '../src/services/csvService.js'
import { validateRecords, classifyRecord } from '../src/services/validationService.js'
import { parseTestDate } from '../src/validators/dateChecks.js'
import { parseNumber } from '../src/validators/numericChecks.js'

const HEADER = 'well_id,test_date,oil_rate,water_rate,gas_rate,choke_size,flowing_pressure'

// Parses CSV rows (without header) and validates them, like the real endpoint.
function run(rows, options) {
  const { records } = parseWellTestCsv(Buffer.from(`${HEADER}\n${rows.join('\n')}\n`))
  return validateRecords(records, options)
}

const codes = (record) => record.issues.map((issue) => issue.code)
const issueFor = (record, code, field) =>
  record.issues.find((issue) => issue.code === code && (!field || issue.field === field))

describe('valid data', () => {
  test('1. valid records are VALID and the summary is all zeros except totals', () => {
    const { summary, records } = run([
      'OML182-W01,2026-11-10,450,120,850000,32,850',
      'OML182-W01,2026-11-11,445,125,845000,32,840',
      'OML182-W02,2026-11-10,320,90,600000,28,720',
    ])
    assert.deepEqual(records.map((r) => r.status), ['VALID', 'VALID', 'VALID'])
    assert.deepEqual(summary, {
      totalRecords: 3,
      validRecords: 3,
      invalidRecords: 0,
      warningRecords: 0,
      totalErrors: 0,
      totalWarnings: 0,
    })
  })

  test('original values are passed through unchanged', () => {
    const { records } = run(['W1,2026-11-10, 450 ,120,850000,32,850'])
    assert.equal(records[0].values.oil_rate, ' 450 ')
    assert.equal(records[0].rowNumber, 2)
  })

  // Tests 2 (empty CSV) and 3 (missing required columns) live in
  // csvService.test.js, because they are rejected before validation runs.
})

describe('rule A: missing values', () => {
  test('4. a blank or spaces-only field is an error naming the column', () => {
    const { records } = run(['W1,2026-11-10,,120,850000,   ,850'])
    const [record] = records
    assert.equal(record.status, 'INVALID')
    assert.ok(issueFor(record, 'MISSING_VALUE', 'oil_rate'))
    assert.ok(issueFor(record, 'MISSING_VALUE', 'choke_size'))
    // A missing number is not reported a second time as "not a number".
    assert.ok(!issueFor(record, 'INVALID_NUMBER'))
  })

  test('missing well_id and test_date are reported', () => {
    const { records } = run([',,1,1,1,1,1'])
    assert.ok(issueFor(records[0], 'MISSING_VALUE', 'well_id'))
    assert.ok(issueFor(records[0], 'MISSING_VALUE', 'test_date'))
  })
})

describe('rule B: duplicates', () => {
  test('5. every record sharing well_id and test_date is an error', () => {
    const { records, summary } = run([
      'W1,2026-11-10,450,120,850000,32,850',
      'W2,2026-11-10,300,90,600000,28,720',
      'W1,2026-11-10,455,118,851000,32,845',
    ])
    assert.equal(records[0].status, 'INVALID')
    assert.equal(records[1].status, 'VALID') // same date, different well
    assert.equal(records[2].status, 'INVALID')
    assert.match(issueFor(records[0], 'DUPLICATE_TEST').message, /row 4/)
    assert.match(issueFor(records[2], 'DUPLICATE_TEST').message, /row 2/)
    assert.equal(summary.totalErrors, 2)
  })
})

describe('rule C: dates', () => {
  test('6. invalid dates are errors', () => {
    const bad = ['2026-02-30', '2026-13-01', '2026/11/10', '10-11-2026', '2026-1-5', 'tomorrow']
    const { records } = run(bad.map((date, i) => `W${i},${date},1,1,1,1,1`))
    for (const record of records) {
      assert.equal(record.status, 'INVALID', record.values.test_date)
      assert.ok(issueFor(record, 'INVALID_DATE'))
    }
  })

  test('real calendar dates, including leap days, are accepted', () => {
    assert.equal(parseTestDate('2028-02-29'), '2028-02-29')
    assert.equal(parseTestDate('2026-02-29'), null)
    assert.equal(parseTestDate(' 2026-11-10 '), '2026-11-10')
  })
})

describe('rule D: numeric values', () => {
  test('7. values that are not plain numbers are errors', () => {
    const { records } = run(['W1,2026-11-10,abc,"1,200",12a,Infinity,850'])
    const fields = records[0].issues
      .filter((issue) => issue.code === 'INVALID_NUMBER')
      .map((issue) => issue.field)
    assert.deepEqual(fields, ['oil_rate', 'water_rate', 'gas_rate', 'choke_size'])
  })

  test('a number too large to represent is rejected, not read as Infinity', () => {
    const huge = '9'.repeat(400) // matches the number pattern, but Number() gives Infinity
    assert.equal(Number(huge), Infinity)
    assert.equal(parseNumber(huge), null)
    assert.equal(parseNumber(`-${huge}`), null)

    const { records } = run([`W1,2026-11-10,${huge},1,1,1,1`])
    assert.equal(records[0].status, 'INVALID')
    assert.deepEqual(codes(records[0]), ['INVALID_NUMBER'])
    assert.equal(issueFor(records[0], 'INVALID_NUMBER').field, 'oil_rate')
  })

  test('decimals and signs parse correctly', () => {
    assert.equal(parseNumber('450.5'), 450.5)
    assert.equal(parseNumber('.5'), 0.5)
    assert.equal(parseNumber('-3'), -3)
    assert.equal(parseNumber('1e3'), null)
  })
})

describe('rules E to G: value ranges', () => {
  test('8. negative production rates are errors', () => {
    const { records } = run(['W1,2026-11-10,-1,-2,-3,32,850'])
    const fields = records[0].issues.filter((i) => i.code === 'NEGATIVE_RATE').map((i) => i.field)
    assert.deepEqual(fields, ['oil_rate', 'water_rate', 'gas_rate'])
  })

  test('9. a zero oil rate is accepted', () => {
    const { records } = run(['W1,2026-11-10,0,0,0,32,850'])
    assert.equal(records[0].status, 'VALID')
  })

  test('10. negative flowing pressure is an error, zero is accepted', () => {
    const { records } = run(['W1,2026-11-10,1,1,1,32,-5', 'W2,2026-11-10,1,1,1,32,0'])
    assert.ok(issueFor(records[0], 'NEGATIVE_PRESSURE'))
    assert.equal(records[1].status, 'VALID')
  })

  test('11. zero or negative choke size is an error', () => {
    const { records } = run(['W1,2026-11-10,1,1,1,0,850', 'W2,2026-11-10,1,1,1,-4,850'])
    assert.ok(issueFor(records[0], 'INVALID_CHOKE_SIZE'))
    assert.ok(issueFor(records[1], 'INVALID_CHOKE_SIZE'))
  })
})

describe('rule H: production changes', () => {
  test('12. a change above 50% is a warning on the later test', () => {
    const { records } = run([
      'W1,2026-11-10,400,100,800000,32,850',
      'W1,2026-11-11,150,100,800000,32,850', // oil -62.5%
    ])
    assert.equal(records[0].status, 'VALID')
    assert.equal(records[1].status, 'WARNING')
    const issue = issueFor(records[1], 'SUSPICIOUS_CHANGE', 'oil_rate')
    assert.equal(issue.severity, 'warning')
    assert.match(issue.message, /decreased by 62.5%/)
  })

  test('13. changes below or exactly at 50% are not flagged', () => {
    const { records } = run([
      'W1,2026-11-10,400,100,800000,32,850',
      'W1,2026-11-11,500,150,600000,32,850', // +25%, +50% exactly, -25%
    ])
    assert.equal(records[1].status, 'VALID')
  })

  test('water and gas rates are checked too', () => {
    const { records } = run([
      'W1,2026-11-10,400,100,800000,32,850',
      'W1,2026-11-11,400,200,300000,32,850',
    ])
    assert.deepEqual(
      records[1].issues.map((i) => i.field),
      ['water_rate', 'gas_rate'],
    )
  })

  test('16. different wells are never compared with each other', () => {
    const { records } = run([
      'W1,2026-11-10,400,100,800000,32,850',
      'W2,2026-11-11,50,10,90000,20,500',
    ])
    assert.deepEqual(records.map((r) => r.status), ['VALID', 'VALID'])
  })

  test('17. tests are compared in date order, not file order', () => {
    const { records } = run([
      'W1,2026-11-11,200,100,800000,32,850',
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,2026-11-12,210,100,800000,32,850',
    ])
    // Date order: 100 (11-10) -> 200 (11-11) +100% -> 210 (11-12) +5%
    assert.equal(records[0].status, 'WARNING')
    assert.equal(records[1].status, 'VALID')
    assert.equal(records[2].status, 'VALID')
  })

  test('an invalid or negative value is skipped, not used as the baseline', () => {
    const { records } = run([
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,2026-11-11,abc,100,800000,32,850',
      'W1,2026-11-12,-5,100,800000,32,850',
      'W1,2026-11-13,120,100,800000,32,850', // compared with 100: +20%
    ])
    assert.deepEqual(codes(records[1]), ['INVALID_NUMBER'])
    assert.deepEqual(codes(records[2]), ['NEGATIVE_RATE'])
    assert.equal(records[3].status, 'VALID')
  })

  test('a rise from zero is a warning; zero to zero is not', () => {
    const { records } = run([
      'W1,2026-11-10,0,0,800000,32,850',
      'W1,2026-11-11,120,0,800000,32,850',
    ])
    const issue = issueFor(records[1], 'SUSPICIOUS_CHANGE', 'oil_rate')
    assert.match(issue.message, /rose from 0/)
    assert.equal(records[1].issues.length, 1)
  })

  test('duplicate records are left out of the comparison', () => {
    const { records } = run([
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,2026-11-11,900,100,800000,32,850',
      'W1,2026-11-11,905,100,800000,32,850',
      'W1,2026-11-12,110,100,800000,32,850', // compared with 100, not 900
    ])
    assert.deepEqual(codes(records[1]), ['DUPLICATE_TEST'])
    assert.equal(records[3].status, 'VALID')
  })

  test('records with an invalid date are left out of the comparison', () => {
    const { records } = run([
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,not-a-date,900,100,800000,32,850',
      'W1,2026-11-12,110,100,800000,32,850',
    ])
    assert.deepEqual(codes(records[1]), ['INVALID_DATE'])
    assert.equal(records[2].status, 'VALID')
  })

  test('the threshold is configurable', () => {
    const rows = ['W1,2026-11-10,100,100,800000,32,850', 'W1,2026-11-11,120,100,800000,32,850']
    assert.equal(run(rows).records[1].status, 'VALID')
    assert.equal(run(rows, { threshold: 0.1 }).records[1].status, 'WARNING')
  })
})

describe('classification and counting', () => {
  test('14. one record can have several issues, and all are reported', () => {
    const { records, summary } = run(['W1,2026-02-30,-10,abc,,0,-1'])
    assert.deepEqual(codes(records[0]).sort(), [
      'INVALID_CHOKE_SIZE',
      'INVALID_DATE',
      'INVALID_NUMBER',
      'MISSING_VALUE',
      'NEGATIVE_PRESSURE',
      'NEGATIVE_RATE',
    ])
    assert.equal(summary.invalidRecords, 1)
    assert.equal(summary.totalErrors, 6)
  })

  test('15. a record with only warnings is WARNING, never INVALID', () => {
    const { records } = run([
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,2026-11-11,300,300,90000,32,850', // three warnings, no errors
    ])
    assert.equal(records[1].issues.length, 3)
    assert.equal(records[1].status, 'WARNING')
  })

  test('a record with an error and a warning is INVALID', () => {
    const { records } = run([
      'W1,2026-11-10,100,100,800000,32,850',
      'W1,2026-11-11,300,100,800000,0,850', // oil warning + choke error
    ])
    assert.equal(records[1].status, 'INVALID')
    assert.deepEqual(codes(records[1]).sort(), ['INVALID_CHOKE_SIZE', 'SUSPICIOUS_CHANGE'])
  })

  test('record counts and issue counts are kept separately', () => {
    const { summary } = run([
      'W1,2026-11-10,100,100,800000,32,850', // VALID
      'W1,2026-11-11,300,300,800000,32,850', // WARNING (2 warnings)
      'W2,2026-11-10,-1,-1,1,1,1', // INVALID (2 errors)
    ])
    assert.deepEqual(summary, {
      totalRecords: 3,
      validRecords: 1,
      invalidRecords: 1,
      warningRecords: 1,
      totalErrors: 2,
      totalWarnings: 2,
    })
  })

  test('classifyRecord', () => {
    assert.equal(classifyRecord([]), 'VALID')
    assert.equal(classifyRecord([{ severity: 'warning' }]), 'WARNING')
    assert.equal(classifyRecord([{ severity: 'warning' }, { severity: 'error' }]), 'INVALID')
  })
})
