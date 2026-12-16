# WellCheck

**Well Test Data Quality Checker · MVP v1.0**

WellCheck validates well test data in CSV format against predefined data-quality
rules and reports errors and warnings before the data is used for engineering
analysis.

> Status: **Stage 4 (frontend) complete.** The downloadable report is not
> implemented yet.

## Project structure

```
wellcheck/
  package.json          root scripts: run both apps, run tests
  client/               React + Vite frontend
    vite.config.js      dev proxy: /api -> http://localhost:3001
    src/
      App.jsx           screen state: choose file -> validate -> results
      config.js         display-only: required columns, 5 MB limit
      rules.js          display-only: rule letters (A to H) and names
      api/
        validationApi.js  calls /api/validate, turns failures into messages
      components/
        AppHeader.jsx         name, subtitle, API status lamp, version
        SectionLabel.jsx      technical section headings
        UploadPanel.jsx       drag-and-drop, browse, quick file checks
        EmptyState.jsx        what WellCheck does, before any upload
        SummaryCards.jsx      status bar + record and issue readouts
        FlaggedRecordsTable.jsx  exceptions list; cards on phones
        ErrorMessage.jsx      alarm-style error banner
        icons.jsx             inline SVG icons and severity markers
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

## Interface design

The interface follows the principles of a high-performance HMI (ISA-101), the
style used for modern plant control screens:

- **Greyscale when normal.** Colour is reserved for abnormal states, so red and
  amber always mean "look here". A readout such as *Invalid* only turns red
  when its value is above zero.
- **Shape as well as colour.** Errors are marked with a red square and warnings
  with an amber triangle, so severity still reads for colour-blind users.
- **Values at fault are boxed** in the exceptions list, the way an HMI marks an
  abnormal measurement.
- **Data in monospace** (IBM Plex Mono) so numbers line up; IBM Plex Sans for
  text. Both fonts are bundled with the app through `@fontsource`, so no
  external font service is called.
- The header shows a live **API status lamp** from `GET /api/health`.

## Using the app

1. Open http://localhost:5173.
2. Drag a CSV onto the upload area, or press **Browse files**.
3. Press **Validate file**.
4. Review the summary and the exceptions list. Values at fault are boxed in red
   (error) or amber (warning). On phones each flagged record is shown as a card.
5. Press **Validate another file** to start again.

The frontend contains no validation rules. It only sends the file to the
backend and displays the results. It does check the file name and size before
uploading so the user gets instant feedback, but the backend repeats those
checks and has the final say.

## Verify the backend

1. Call the health endpoint:
   ```bash
   curl http://localhost:3001/api/health
   curl http://localhost:5173/api/health   # through the Vite proxy
   ```
   Expected response:
   ```json
   { "status": "ok", "service": "wellcheck-api", "timestamp": "..." }
   ```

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
