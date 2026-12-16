import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse } from 'csv-parse/sync'
import { createApp } from '../src/app.js'
import { reportFilename } from '../src/controllers/reportController.js'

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

async function postReport(content, filename = 'tests.csv') {
  const form = new FormData()
  if (content !== null) form.append('file', new Blob([content], { type: 'text/csv' }), filename)
  return fetch(`${baseUrl}/api/reports`, { method: 'POST', body: form })
}

test('POST /api/reports returns a CSV download for the uploaded file', async () => {
  const sample = await readFile(
    new URL('../../sample-data/well_tests_with_issues.csv', import.meta.url),
  )
  const response = await postReport(sample, 'well_tests_with_issues.csv')

  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/csv; charset=utf-8/)
  assert.match(
    response.headers.get('content-disposition'),
    /^attachment; filename="?well_tests_with_issues_wellcheck_report\.csv"?$/,
  )

  const rows = parse(await response.text(), { bom: true, columns: true })
  assert.equal(rows.length, 12)
  assert.deepEqual(
    rows.map((row) => row.validation_status).filter((s) => s === 'INVALID').length,
    6,
  )
  // Original measurements are preserved, including the quoted thousands value.
  assert.equal(rows[11].gas_rate, '1,200,000')
  assert.equal(rows[6].water_rate, '')
})

test('POST /api/reports returns the same JSON errors as /api/validate', async () => {
  const missing = await postReport('well_id,test_date\nW1,2026-11-10\n')
  assert.equal(missing.status, 422)
  assert.equal((await missing.json()).error.code, 'MISSING_COLUMNS')

  const noFile = await postReport(null)
  assert.equal(noFile.status, 400)
  assert.equal((await noFile.json()).error.code, 'NO_FILE')

  const wrongType = await postReport('x', 'notes.txt')
  assert.equal(wrongType.status, 415)
})

test('report filenames are derived safely from the upload name', () => {
  assert.equal(reportFilename('well tests.csv'), 'well_tests_wellcheck_report.csv')
  assert.equal(reportFilename('DATA.CSV'), 'DATA_wellcheck_report.csv')
  assert.equal(reportFilename('../../evil".csv'), 'evil_wellcheck_report.csv')
  assert.equal(reportFilename('field data.v2.csv'), 'field_data_v2_wellcheck_report.csv')
  assert.equal(reportFilename('.csv'), 'well_tests_wellcheck_report.csv')
})
