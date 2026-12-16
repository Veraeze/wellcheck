import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from 'csv-parse/sync'
import { parseWellTestCsv } from '../src/services/csvService.js'
import { validateRecords } from '../src/services/validationService.js'
import {
  generateReport,
  escapeCsvValue,
  REPORT_COLUMNS,
  ISSUE_SEPARATOR,
} from '../src/utils/reportGenerator.js'

// Uploaded CSV -> validation -> report -> parsed back into rows.
function roundTrip(csvText) {
  const { columns, records } = parseWellTestCsv(Buffer.from(csvText))
  const { records: results } = validateRecords(records)
  const report = generateReport(columns, results)
  const rows = parse(report, { bom: true, columns: true })
  return { columns, records, report, rows }
}

const HEADER = 'well_id,test_date,oil_rate,water_rate,gas_rate,choke_size,flowing_pressure'

test('18. the report preserves every original value exactly', () => {
  const input = [
    `${HEADER},comment`,
    'W1,2026-11-10, 450 ,120,850000,32,850,first test',
    'W1,2026-11-11,445,,845000,32,840,"choke ""fully"" open"',
    'W2,2026-11-10,320,90,"1,200,000",28,720,',
    'W2,2026-11-11,abc,-5,600000,0,-10,"line one, line two"',
    'W3,2026-02-30,0,0,0,36,0,',
  ].join('\n')

  const { columns, records, rows } = roundTrip(input)

  assert.equal(rows.length, records.length)
  rows.forEach((row, i) => {
    for (const column of columns) {
      assert.equal(row[column], records[i].values[column], `row ${i + 2}, ${column}`)
    }
  })
})

test('the report header is the original columns followed by the result columns', () => {
  const { report } = roundTrip(`${HEADER},comment\nW1,2026-11-10,1,1,1,1,1,x\n`)
  const header = report.replace(/^﻿/, '').split('\r\n')[0]
  assert.equal(header, `${HEADER},comment,${REPORT_COLUMNS.join(',')}`)
})

test('every record is included in file order, with status and source row', () => {
  const { rows } = roundTrip(
    [HEADER, 'W1,2026-11-10,1,1,1,1,1', 'W1,2026-11-10,1,1,1,0,1', 'W2,2026-11-10,1,1,1,1,1'].join('\n'),
  )
  assert.deepEqual(
    rows.map((row) => [row.source_row, row.well_id, row.validation_status]),
    [
      ['2', 'W1', 'INVALID'],
      ['3', 'W1', 'INVALID'],
      ['4', 'W2', 'VALID'],
    ],
  )
  assert.equal(rows[2].issue_codes, '')
})

test('several issues share one cell, in the same order across columns', () => {
  const { rows } = roundTrip(`${HEADER}\nW1,2026-11-10,-1,abc,1,0,1\n`)
  const codes = rows[0].issue_codes.split(ISSUE_SEPARATOR)
  const descriptions = rows[0].issue_descriptions.split(ISSUE_SEPARATOR)
  const severities = rows[0].issue_severities.split(ISSUE_SEPARATOR)

  assert.deepEqual(codes, ['NEGATIVE_RATE', 'INVALID_NUMBER', 'INVALID_CHOKE_SIZE'])
  assert.equal(descriptions.length, 3)
  assert.match(descriptions[1], /water_rate "abc"/)
  assert.deepEqual(severities, ['error', 'error', 'error'])
})

test('warnings are reported with warning severity', () => {
  const { rows } = roundTrip(
    [HEADER, 'W1,2026-11-10,100,100,800000,32,850', 'W1,2026-11-11,300,100,800000,32,850'].join('\n'),
  )
  assert.equal(rows[1].validation_status, 'WARNING')
  assert.equal(rows[1].issue_codes, 'SUSPICIOUS_CHANGE')
  assert.equal(rows[1].issue_severities, 'warning')
})

test('the report starts with a UTF-8 BOM and uses CRLF line endings', () => {
  const { report } = roundTrip(`${HEADER}\nW1,2026-11-10,1,1,1,1,1\n`)
  assert.ok(report.startsWith('﻿'))
  assert.ok(report.endsWith('\r\n'))
  assert.equal(report.split('\r\n').length, 3) // header, one row, trailing empty
})

test('escapeCsvValue quotes only when needed', () => {
  assert.equal(escapeCsvValue('450'), '450')
  assert.equal(escapeCsvValue(''), '')
  assert.equal(escapeCsvValue('1,200'), '"1,200"')
  assert.equal(escapeCsvValue('say "hi"'), '"say ""hi"""')
  assert.equal(escapeCsvValue(' 450 '), '" 450 "')
  assert.equal(escapeCsvValue('a\nb'), '"a\nb"')
  assert.equal(escapeCsvValue(12), '12')
})

test('formula-like text is neutralised, but negative numbers are untouched', () => {
  assert.equal(escapeCsvValue('-15'), '-15')
  assert.equal(escapeCsvValue('+2.5'), '+2.5')
  assert.equal(escapeCsvValue('=SUM(A1:A9)'), "'=SUM(A1:A9)")
  assert.equal(escapeCsvValue('@cmd'), "'@cmd")
  assert.equal(escapeCsvValue('-abc'), "'-abc")
  // A huge negative number is invalid, but it is still written unchanged.
  const hugeNegative = `-${'9'.repeat(400)}`
  assert.equal(escapeCsvValue(hugeNegative), hugeNegative)
  assert.equal(escapeCsvValue('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
})
