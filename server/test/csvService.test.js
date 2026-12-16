import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertCsvFile, parseWellTestCsv, REQUIRED_COLUMNS } from '../src/services/csvService.js'
import { HttpError } from '../src/utils/httpError.js'

const HEADER = REQUIRED_COLUMNS.join(',')
const csv = (text) => Buffer.from(text, 'utf-8')

// Asserts that fn throws an HttpError with the given status and code.
function assertHttpError(fn, status, code) {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof HttpError, `expected HttpError, got ${err}`)
    assert.equal(err.status, status)
    assert.equal(err.code, code)
    return true
  })
}

test('parses valid records and keeps original values unchanged', () => {
  const { columns, records } = parseWellTestCsv(
    csv(`${HEADER}\nOML182-W01,2026-11-10,450,120,850000,32,850\nOML182-W02,2026-11-10, 0 ,90,600000,28,720\n`),
  )
  assert.deepEqual(columns, REQUIRED_COLUMNS)
  assert.equal(records.length, 2)
  assert.equal(records[0].rowNumber, 2)
  assert.equal(records[0].values.well_id, 'OML182-W01')
  assert.equal(records[1].values.oil_rate, ' 0 ') // not trimmed or converted
})

test('ignores a UTF-8 BOM and spaces around header names', () => {
  const header = '﻿' + REQUIRED_COLUMNS.map((c) => ` ${c} `).join(',')
  const { columns } = parseWellTestCsv(csv(`${header}\nW1,2026-11-10,1,1,1,1,1\n`))
  assert.deepEqual(columns, REQUIRED_COLUMNS)
})

test('keeps extra columns', () => {
  const { columns, records } = parseWellTestCsv(
    csv(`${HEADER},comment\nW1,2026-11-10,1,1,1,1,1,retest\n`),
  )
  assert.ok(columns.includes('comment'))
  assert.equal(records[0].values.comment, 'retest')
})

test('skips blank lines and reports the real file line number', () => {
  const { records } = parseWellTestCsv(csv(`${HEADER}\n\nW1,2026-11-10,1,1,1,1,1\n`))
  assert.equal(records.length, 1)
  assert.equal(records[0].rowNumber, 3)
})

test('rejects an empty file', () => {
  assertHttpError(() => parseWellTestCsv(csv('')), 400, 'EMPTY_FILE')
  assertHttpError(() => parseWellTestCsv(csv('﻿  \n\n')), 400, 'EMPTY_FILE')
})

test('rejects a header with no data rows', () => {
  assertHttpError(() => parseWellTestCsv(csv(`${HEADER}\n`)), 400, 'NO_DATA_ROWS')
})

test('rejects missing required columns and names them', () => {
  const header = REQUIRED_COLUMNS.filter((c) => c !== 'gas_rate' && c !== 'choke_size').join(',')
  try {
    parseWellTestCsv(csv(`${header}\nW1,2026-11-10,1,1,1\n`))
    assert.fail('expected an error')
  } catch (err) {
    assert.equal(err.status, 422)
    assert.equal(err.code, 'MISSING_COLUMNS')
    assert.match(err.message, /gas_rate, choke_size/)
  }
})

test('header names are case-sensitive', () => {
  const header = HEADER.replace('oil_rate', 'OIL_RATE')
  assertHttpError(
    () => parseWellTestCsv(csv(`${header}\nW1,2026-11-10,1,1,1,1,1\n`)),
    422,
    'MISSING_COLUMNS',
  )
})

test('rejects duplicate column names', () => {
  assertHttpError(
    () => parseWellTestCsv(csv(`${HEADER},oil_rate\nW1,2026-11-10,1,1,1,1,1,2\n`)),
    422,
    'DUPLICATE_COLUMNS',
  )
})

test('rejects rows with the wrong number of fields', () => {
  try {
    parseWellTestCsv(csv(`${HEADER}\nW1,2026-11-10,1,1,1,1,1\nW2,2026-11-10,1,1\n`))
    assert.fail('expected an error')
  } catch (err) {
    assert.equal(err.code, 'INVALID_CSV_STRUCTURE')
    assert.match(err.message, /Line 3/)
  }
})

test('rejects an unclosed quote', () => {
  assertHttpError(
    () => parseWellTestCsv(csv(`${HEADER}\n"W1,2026-11-10,1,1,1,1,1\n`)),
    422,
    'INVALID_CSV_STRUCTURE',
  )
})

test('assertCsvFile rejects non-.csv names', () => {
  assertHttpError(
    () => assertCsvFile({ originalname: 'data.xlsx', buffer: csv(HEADER) }),
    415,
    'UNSUPPORTED_FILE_TYPE',
  )
})

test('assertCsvFile rejects binary content renamed to .csv', () => {
  const zipLike = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0x08, 0x00])
  assertHttpError(
    () => assertCsvFile({ originalname: 'data.csv', buffer: zipLike }),
    415,
    'UNSUPPORTED_FILE_TYPE',
  )
})

test('assertCsvFile accepts an uppercase .CSV extension', () => {
  assert.doesNotThrow(() => assertCsvFile({ originalname: 'DATA.CSV', buffer: csv(HEADER) }))
})
