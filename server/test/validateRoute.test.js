import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createApp } from '../src/app.js'
import { MAX_FILE_SIZE_BYTES } from '../src/middleware/upload.js'

let server
let baseUrl

before(async () => {
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://localhost:${server.address().port}`
})

after(() => {
  server.close()
})

// Sends a multipart/form-data upload, like the browser will.
async function upload(content, filename = 'tests.csv', type = 'text/csv') {
  const form = new FormData()
  if (content !== null) form.append('file', new Blob([content], { type }), filename)
  const response = await fetch(`${baseUrl}/api/validate`, { method: 'POST', body: form })
  return { status: response.status, body: await response.json() }
}

test('POST /api/validate accepts the sample CSV', async () => {
  const sample = await readFile(new URL('../../sample-data/well_tests_sample.csv', import.meta.url))
  const { status, body } = await upload(sample, 'well_tests_sample.csv')
  assert.equal(status, 200)
  assert.equal(body.success, true)
  assert.equal(body.filename, 'well_tests_sample.csv')
  assert.equal(body.totalRecords, 5)
  assert.equal(body.validRecords, 4)
  assert.equal(body.totalErrors, 0)
  // OML182-W02 drops from 320 to 0 oil. Zero is not an error, but the 100%
  // drop exceeds the 50% screening threshold, so the record is a WARNING.
  const zeroOil = body.records[3]
  assert.equal(zeroOil.values.oil_rate, '0')
  assert.equal(zeroOil.status, 'WARNING')
  assert.deepEqual(zeroOil.issues.map((i) => i.code), ['SUSPICIOUS_CHANGE'])
})

test('POST /api/validate returns statuses, issues and summary counts', async () => {
  const sample = await readFile(
    new URL('../../sample-data/well_tests_with_issues.csv', import.meta.url),
  )
  const { status, body } = await upload(sample, 'well_tests_with_issues.csv')
  assert.equal(status, 200)
  assert.deepEqual(
    {
      totalRecords: body.totalRecords,
      validRecords: body.validRecords,
      invalidRecords: body.invalidRecords,
      warningRecords: body.warningRecords,
      totalErrors: body.totalErrors,
      totalWarnings: body.totalWarnings,
    },
    {
      totalRecords: 12,
      validRecords: 5,
      invalidRecords: 6,
      warningRecords: 1,
      totalErrors: 9,
      totalWarnings: 2,
    },
  )
  assert.equal(body.productionChangeThreshold, 0.5)

  const shutIn = body.records.find((r) => r.rowNumber === 7)
  assert.equal(shutIn.status, 'WARNING')
  assert.deepEqual(Object.keys(shutIn.issues[0]).sort(), ['code', 'field', 'message', 'severity'])
})

test('returns 400 when no file is sent', async () => {
  const { status, body } = await upload(null)
  assert.equal(status, 400)
  assert.equal(body.error.code, 'NO_FILE')
})

test('returns 415 for a non-CSV file, even with a text/csv MIME type', async () => {
  const { status, body } = await upload('hello', 'notes.txt', 'text/csv')
  assert.equal(status, 415)
  assert.equal(body.error.code, 'UNSUPPORTED_FILE_TYPE')
})

test('returns 413 for a file over 5 MB', async () => {
  const { status, body } = await upload('a'.repeat(MAX_FILE_SIZE_BYTES + 1))
  assert.equal(status, 413)
  assert.equal(body.error.code, 'FILE_TOO_LARGE')
})

test('returns 422 with a readable message for missing columns', async () => {
  const { status, body } = await upload('well_id,test_date\nW1,2026-11-10\n')
  assert.equal(status, 422)
  assert.equal(body.error.code, 'MISSING_COLUMNS')
  assert.match(body.error.message, /oil_rate/)
  assert.equal(body.error.stack, undefined)
})

test('returns 400 for an empty CSV', async () => {
  const { status, body } = await upload('')
  assert.equal(status, 400)
  assert.equal(body.error.code, 'EMPTY_FILE')
})

test('returns 400 when the file is sent in the wrong form field', async () => {
  const form = new FormData()
  form.append('upload', new Blob(['x']), 'tests.csv')
  const response = await fetch(`${baseUrl}/api/validate`, { method: 'POST', body: form })
  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'INVALID_UPLOAD')
})
