# WellCheck

**Well Test Data Quality Checker · MVP v1.0**

WellCheck validates well test data in CSV format against predefined data-quality
rules and reports errors and warnings before the data is used for engineering
analysis.

> Status: **Stage 3 (validation engine) complete.** The results screen and the
> downloadable report are not implemented yet.

## Project structure

```
wellcheck/
  package.json          root scripts: run both apps, run tests
  client/               React + Vite frontend
    vite.config.js      dev proxy: /api -> http://localhost:3001
    src/
  server/               Node.js + Express backend
    src/
      app.js            builds the Express app (no listen)
      server.js         starts the app on port 3001
      config/
        validationConfig.js  required columns, 50% threshold
      routes/           URL -> handler wiring
      middleware/
        upload.js       Multer: in-memory, 5 MB, one file
      controllers/
        validationController.js
      services/
        csvService.js        file-type check, CSV parsing, structure checks
        validationService.js runs all rules, sets status, builds summary
      validators/
        requiredFields.js    rule A
        duplicateChecks.js   rule B
        dateChecks.js        rule C
        numericChecks.js     rules D to G
        productionChanges.js rule H
      utils/
        httpError.js    error with HTTP status + user-facing message
    test/
  sample-data/
    well_tests_sample.csv       synthetic sample data from the brief
    well_tests_with_issues.csv  synthetic data that triggers every rule
```

## Requirements

- Node.js 20 or later (developed on Node 22)
- npm

## Setup

```bash
npm run install:all
```

This installs the root dev tool (`concurrently`), then the server and client
dependencies.

## Run in development

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

The frontend calls `/api/...` on its own origin. Vite's dev server proxies those
requests to the Express backend, so no CORS configuration is needed.

To run the apps separately instead, use `npm run dev` inside `server/` and inside
`client/` in two terminals.

## Verify the connection

1. Open http://localhost:5173. The page should show **Backend connected**.
2. Or call the endpoint directly:
   ```bash
   curl http://localhost:3001/api/health
   curl http://localhost:5173/api/health   # through the Vite proxy
   ```
   Expected response:
   ```json
   { "status": "ok", "service": "wellcheck-api", "timestamp": "..." }
   ```
3. Stop the backend and reload the page: it should show **Backend not reachable**.

## Tests

```bash
npm test
```

Runs the backend tests with Node's built-in test runner (`node --test`).

## API

| Method | Path          | Description          |
|--------|---------------|----------------------|
| GET    | `/api/health` | Backend health check |
| POST   | `/api/validate` | Upload one CSV (multipart field `file`) |

Try it:

```bash
curl -F "file=@sample-data/well_tests_sample.csv" http://localhost:3001/api/validate
```

Errors are returned as `{ "success": false, "error": { "code", "message" } }`:

| Status | Code | When |
|--------|------|------|
| 400 | `NO_FILE` | No file in the `file` field |
| 400 | `INVALID_UPLOAD` | Wrong field name, more than one file, or malformed upload |
| 400 | `EMPTY_FILE` | The file is empty |
| 400 | `NO_DATA_ROWS` | Header row only |
| 413 | `FILE_TOO_LARGE` | Larger than 5 MB |
| 415 | `UNSUPPORTED_FILE_TYPE` | Not a `.csv`, binary content, or not UTF-8 text |
| 422 | `MISSING_COLUMNS` | One or more required columns are missing |
| 422 | `DUPLICATE_COLUMNS` | A column name appears twice |
| 422 | `INVALID_CSV_STRUCTURE` | Rows with the wrong number of fields, unclosed quotes |
| 500 | `SERVER_ERROR` | Unexpected failure (details are logged, never sent) |

A successful response looks like this (shortened):

```json
{
  "success": true,
  "filename": "well_tests_with_issues.csv",
  "totalRecords": 12,
  "validRecords": 5,
  "invalidRecords": 6,
  "warningRecords": 1,
  "totalErrors": 9,
  "totalWarnings": 2,
  "productionChangeThreshold": 0.5,
  "columns": ["well_id", "test_date", "..."],
  "records": [
    {
      "rowNumber": 7,
      "values": { "well_id": "OML182-W02", "test_date": "2026-11-11", "oil_rate": "0", "...": "..." },
      "status": "WARNING",
      "issues": [
        {
          "code": "SUSPICIOUS_CHANGE",
          "field": "oil_rate",
          "severity": "warning",
          "message": "oil_rate decreased by 100% (from 320 on 2026-11-10 to 0), above the 50% screening threshold."
        }
      ]
    }
  ]
}
```

`rowNumber` is the row in the CSV file (the header is row 1), so it matches
the row number shown in a spreadsheet. `values` holds the original text exactly
as uploaded.

## Input schema

Required columns (exact, case-sensitive names; spaces around names and a UTF-8
BOM are ignored). Extra columns are allowed and kept, but not validated.

| Column | Type | Unit |
|---|---|---|
| well_id | String | N/A |
| test_date | Date | YYYY-MM-DD |
| oil_rate | Number | STB/day |
| water_rate | Number | STB/day |
| gas_rate | Number | scf/day |
| choke_size | Number | inches |
| flowing_pressure | Number | psi |

## Validation rules

Every rule runs on every record; a record is never abandoned after its first
issue. Original values are never corrected, removed or modified.

| Rule | Code | Severity | Flags |
|---|---|---|---|
| A | `MISSING_VALUE` | error | A required field that is empty or only spaces |
| B | `DUPLICATE_TEST` | error | Every record sharing the same `well_id` and `test_date` |
| C | `INVALID_DATE` | error | `test_date` not in `YYYY-MM-DD` form, or not a real date (e.g. `2026-02-30`) |
| D | `INVALID_NUMBER` | error | A numeric field that is not a plain decimal number (e.g. `abc`, `1,200`) |
| E | `NEGATIVE_RATE` | error | `oil_rate`, `water_rate` or `gas_rate` below zero (zero is accepted) |
| F | `NEGATIVE_PRESSURE` | error | `flowing_pressure` below zero (zero is accepted) |
| G | `INVALID_CHOKE_SIZE` | error | `choke_size` zero or negative |
| H | `SUSPICIOUS_CHANGE` | warning | A rate changing by more than 50% from the previous valid test of the same well |

A missing field is reported once, as missing, not again as an invalid number.

**Record status:** any error makes a record `INVALID`; warnings alone make it
`WARNING`; no issues makes it `VALID`. A warning never makes a record invalid.
Record counts and issue counts are reported separately, because one record can
have several issues.

### Rule H in detail

- Records are grouped by `well_id` and sorted by `test_date`; file order does
  not matter. Different wells are never compared.
- Each rate is compared with the **previous valid value of that same rate**:
  the last earlier test where it was a valid, non-negative number. An invalid
  value is skipped rather than used as a baseline.
- Records with an invalid date, and duplicate records, are left out of the
  comparison because they cannot be placed reliably in time.
- Change = |new − previous| ÷ previous. A change of exactly 50% is not flagged.
- If the previous value was 0 and the new value is not, a warning is raised
  because a percentage change from zero cannot be calculated.
- The 50% threshold is a configurable screening assumption
  (`PRODUCTION_CHANGE_THRESHOLD` in `server/src/config/validationConfig.js`),
  not an established engineering standard.
