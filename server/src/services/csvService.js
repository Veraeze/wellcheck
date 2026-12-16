import { parse } from 'csv-parse/sync'
import { HttpError } from '../utils/httpError.js'

import { REQUIRED_COLUMNS } from '../config/validationConfig.js'

// Re-exported so existing imports from this module keep working.
export { REQUIRED_COLUMNS }

// Checks that an uploaded file really is a CSV text file.
// The browser-supplied MIME type is not trusted, so this looks at the
// extension AND the content. Parsing in parseWellTestCsv is the final check.
export function assertCsvFile(file) {
  if (!file.originalname.toLowerCase().endsWith('.csv')) {
    throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'Only .csv files are supported.')
  }

  const buffer = file.buffer

  // NUL bytes never appear in a text file; they are a sign of a binary file
  // (for example an Excel workbook renamed to .csv).
  if (buffer.includes(0)) {
    throw new HttpError(
      415,
      'UNSUPPORTED_FILE_TYPE',
      'The file does not look like a CSV text file.',
    )
  }

  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new HttpError(
      415,
      'UNSUPPORTED_FILE_TYPE',
      'The file must be a UTF-8 encoded CSV text file.',
    )
  }
}

// Parses a CSV buffer and checks its structure.
// Returns { columns, records }, where each record is
// { rowNumber, values } and values holds the original text of every field.
// Values are NOT trimmed or converted: the original data is preserved.
export function parseWellTestCsv(buffer) {
  const text = buffer.toString('utf-8')

  if (text.replace(/^﻿/, '').trim() === '') {
    throw new HttpError(400, 'EMPTY_FILE', 'The CSV file is empty.')
  }

  let columns = []
  let rows
  try {
    rows = parse(text, {
      bom: true, // ignore the byte-order mark Excel adds to UTF-8 CSVs
      skip_empty_lines: true,
      info: true, // gives the line number of each record
      // Header names must match exactly; only surrounding spaces are ignored.
      columns: (header) => {
        columns = header.map((name) => name.trim())
        return columns
      },
    })
  } catch (err) {
    throw toStructureError(err)
  }

  const duplicates = columns.filter((name, i) => name !== '' && columns.indexOf(name) !== i)
  if (duplicates.length > 0) {
    throw new HttpError(
      422,
      'DUPLICATE_COLUMNS',
      `The CSV header repeats these columns: ${[...new Set(duplicates)].join(', ')}.`,
    )
  }

  const missing = REQUIRED_COLUMNS.filter((name) => !columns.includes(name))
  if (missing.length > 0) {
    throw new HttpError(
      422,
      'MISSING_COLUMNS',
      `The CSV is missing required columns: ${missing.join(', ')}.`,
    )
  }

  if (rows.length === 0) {
    throw new HttpError(
      400,
      'NO_DATA_ROWS',
      'The CSV has a header row but no well test records.',
    )
  }

  const records = rows.map(({ record, info }) => ({
    rowNumber: info.lines, // line in the file, header is line 1
    values: record,
  }))

  return { columns, records }
}

function toStructureError(err) {
  if (err.code === 'CSV_RECORD_INCONSISTENT_COLUMNS' || err.code === 'CSV_RECORD_INCONSISTENT_FIELDS_LENGTH') {
    return new HttpError(
      422,
      'INVALID_CSV_STRUCTURE',
      `Line ${err.lines} has a different number of fields than the header row.`,
    )
  }
  if (err.code === 'CSV_QUOTE_NOT_CLOSED') {
    return new HttpError(
      422,
      'INVALID_CSV_STRUCTURE',
      'The CSV has a quoted value that is never closed.',
    )
  }
  return new HttpError(422, 'INVALID_CSV_STRUCTURE', 'The CSV structure could not be read.')
}
