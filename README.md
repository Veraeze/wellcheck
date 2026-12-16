# WellCheck

**Well Test Data Quality Checker · v1.0**

WellCheck checks well test data before it is used for engineering analysis.
Upload a CSV of well test records and it flags missing values, duplicate tests,
invalid dates and numbers, impossible measurements and suspicious production
changes, explains every issue, and gives you a downloadable validation report.
It never changes your data.

![WellCheck results on desktop](docs/screenshots/desktop-results.png)

> All data in this repository is synthetic. No field data is used.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Using WellCheck](#using-wellcheck)
- [Input schema](#input-schema)
- [Validation rules](#validation-rules)
- [Sample data](#sample-data)
- [Validation report](#validation-report)
- [API](#api)
- [Project structure](#project-structure)
- [Interface design](#interface-design)
- [Testing](#testing)
- [Limitations](#limitations)
- [Future possibilities](#future-possibilities)

---

## Features

- **CSV upload** by drag and drop or file browser, one file, up to 5 MB.
- **Structure checks** before validation: file type, empty files, missing or
  duplicate columns, malformed rows.
- **Eight validation rules** (A to H) covering missing values, duplicates,
  dates, numbers, negative rates and pressure, choke size, and production
  changes above a 50% screening threshold.
- **Errors vs warnings.** Each record is classified as `VALID`, `WARNING` or
  `INVALID`; a warning alone never makes a record invalid.
- **Summary** with record counts and issue counts kept separate.
- **Exceptions list** showing every flagged record, the values at fault and a
  plain-language explanation of each issue.
- **CSV validation report** with the original data, status and issues.
- **Clear error messages** for every failure, never stack traces.
- **Works on desktop and phone.**
- **In-memory processing.** Files are never written to disk or stored.

## Screenshots

| Start screen | Results on a phone | Exceptions on a phone |
|---|---|---|
| ![Start screen](docs/screenshots/desktop-start.png) | ![Summary on a phone](docs/screenshots/mobile-summary.png) | ![Exceptions on a phone](docs/screenshots/mobile-exceptions.png) |

| Phone start screen | Rejected file |
|---|---|
| ![Phone start screen](docs/screenshots/mobile-start.png) | ![Missing columns error](docs/screenshots/error-missing-columns.png) |

## Tech stack

| Part | Technology | Why |
|---|---|---|
| Frontend | React 19, Vite 8, JavaScript | Fast dev server and a small, familiar component model |
| Styling | Plain CSS with variables, IBM Plex fonts via `@fontsource` | No UI framework needed; fonts are bundled, not loaded from a font service |
| Backend | Node.js, Express 5 | Small, well-known HTTP layer; Express 5 forwards thrown errors to the error handler |
| Uploads | Multer (memory storage) | Multipart parsing with a size limit, without writing files to disk |
| CSV parsing | csv-parse | Handles quoting, BOMs and inconsistent rows correctly |
| Tests | Node.js built-in test runner (`node --test`) | No extra test dependency |
| Dev tooling | concurrently | Starts frontend and backend with one command |

There is no database: everything is processed in memory per request.

## Getting started

### Requirements

- Node.js 20 or later (developed on Node 22)
- npm

### Install

```bash
git clone https://github.com/Veraeze/wellcheck.git
cd wellcheck
npm run install:all
```

`install:all` installs the root dev tool, then the server and client
dependencies.

### Run

```bash
npm run dev
```

| App | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3001 |

The frontend calls `/api/...` on its own address. In development, Vite's dev
server forwards those requests to Express (see `client/vite.config.js`), so the
frontend never hard-codes the backend address and no CORS setup is needed.

To run the two apps separately, use `npm run dev` inside `server/` and inside
`client/` in two terminals.

### Open it on your phone

Your phone and computer must be on the same Wi-Fi network.

```bash
npm run dev:phone
```

Vite prints a **Network** address such as `http://192.168.1.20:5173`. Open that
address on the phone. Only the frontend is exposed; it forwards `/api`
requests to the backend on your computer. To pick a sample file on the phone,
save it to the phone first (for example in Files or iCloud Drive).

### Check that it works

```bash
npm test                                       # 64 backend tests
curl http://localhost:5173/api/health          # {"status":"ok",...} through the proxy
curl -F "file=@sample-data/well_tests_field_demo.csv" http://localhost:5173/api/validate
```

The header of the app shows an **API ONLINE** lamp when the backend is reachable.

### Other scripts

| Command | What it does |
|---|---|
| `npm run lint` | Lints the frontend (oxlint) |
| `npm run build` | Builds the frontend into `client/dist` |

## Using WellCheck

1. Open http://localhost:5173.
2. Drag a CSV onto the upload area, or press **Browse files**.
3. Press **Validate file**.
4. Review the summary and the exceptions list. Values at fault are boxed in red
   (error) or amber (warning). On phones each flagged record is shown as a card.
5. Press **Download report** to save the CSV validation report.
6. Press **Validate another file** to start again.

The frontend contains no validation rules: it sends the file to the backend and
displays the results. It checks the file name and size before uploading for
instant feedback, but the backend repeats those checks and has the final say.

## Input schema

One CSV file with these seven columns:

| Column | Type | Unit |
|---|---|---|
| `well_id` | Text | N/A |
| `test_date` | Date | `YYYY-MM-DD` |
| `oil_rate` | Number | STB/day |
| `water_rate` | Number | STB/day |
| `gas_rate` | Number | scf/day |
| `choke_size` | Number | inches |
| `flowing_pressure` | Number | psi |

- Column names must match exactly and are case-sensitive. Spaces around names
  and the byte-order mark that Excel adds are ignored.
- Extra columns are allowed. They are kept in the report but not validated.
- A well can have any number of tests.
- The file must be UTF-8 text, at most 5 MB.

```csv
well_id,test_date,oil_rate,water_rate,gas_rate,choke_size,flowing_pressure
OML182-W01,2026-11-10,450,120,850000,32,850
OML182-W01,2026-11-11,445,125,845000,32,840
OML182-W02,2026-11-10,320,90,600000,28,720
OML182-W02,2026-11-11,0,110,580000,28,700
OML182-W03,2026-11-10,510,140,920000,36,900
```

## Validation rules

Every rule runs on every record; checking does not stop at the first issue.
Original values are never corrected, removed or modified.

| Rule | Code | Severity | Flags |
|---|---|---|---|
| A | `MISSING_VALUE` | error | A required field that is empty or only spaces |
| B | `DUPLICATE_TEST` | error | Every record sharing the same `well_id` and `test_date` |
| C | `INVALID_DATE` | error | `test_date` not in `YYYY-MM-DD` form, or not a real date (e.g. `2026-02-30`) |
| D | `INVALID_NUMBER` | error | A numeric field that is not a plain decimal number (e.g. `abc`, `1,200`, `N/A`) |
| E | `NEGATIVE_RATE` | error | `oil_rate`, `water_rate` or `gas_rate` below zero (zero is accepted) |
| F | `NEGATIVE_PRESSURE` | error | `flowing_pressure` below zero (zero is accepted) |
| G | `INVALID_CHOKE_SIZE` | error | `choke_size` zero or negative |
| H | `SUSPICIOUS_CHANGE` | warning | A rate changing by more than 50% from the previous valid test of the same well |

A missing field is reported once, as missing, not again as an invalid number.

**Record status.** Any error makes a record `INVALID`. Warnings without errors
make it `WARNING`. No issues makes it `VALID`. Record counts and issue counts
are reported separately, because one record can have several issues.

### Rule H in detail

- Records are grouped by `well_id` and sorted by `test_date`; file order does
  not matter. Different wells are never compared.
- Each rate is compared with the **previous valid value of that same rate**: the
  last earlier test where it was a valid, non-negative number. An invalid value
  is skipped rather than used as a baseline.
- Records with an invalid date, and duplicate records, are left out of the
  comparison because they cannot be placed reliably in time.
- Change = |new − previous| ÷ previous. A change of exactly 50% is not flagged.
- If the previous value was 0 and the new value is not, a warning is raised
  because a percentage change from zero cannot be calculated. 0 → 0 is fine.
- The 50% threshold is a **configurable screening assumption**, not an
  established engineering standard. Change `PRODUCTION_CHANGE_THRESHOLD` in
  `server/src/config/validationConfig.js`.

Note that a shut-in (a rate dropping to 0) is not an error, but it is a 100%
change, so it raises a warning. In the example above, `OML182-W02` on
2026-11-11 is a `WARNING` for this reason.

## Sample data

All files are synthetic and live in `sample-data/`.

| File | Records | Expected result |
|---|---|---|
| `well_tests_sample.csv` | 5 | 4 valid, 1 warning (the shut-in example above) |
| `well_tests_with_issues.csv` | 12 | 5 valid, 6 invalid, 1 warning · 9 errors, 2 warnings |
| `well_tests_field_demo.csv` | 61 | 48 valid, 10 invalid, 3 warnings · 10 errors, 3 warnings |

`well_tests_field_demo.csv` simulates five wells (`DEMO-W01` to `DEMO-W05`)
tested daily for 12 days, with gentle decline, rising water cut and small noise.
Issues are planted so that every rule fires at least once. `DEMO-W05` is a dry
well (zero water on every test, which is accepted), and its rows are listed
newest first to show that rule H compares tests in date order.

## Validation report

**How it is generated.** The app keeps no data between requests, so the report
is built from the original file: the frontend sends the same CSV to
`POST /api/reports`, and the backend parses and validates it again and returns
the report as a download named `<file name>_wellcheck_report.csv`. The report
can never drift from the uploaded data, nothing submitted by the browser has to
be trusted, and the upload checks apply to reports too. Validation is fast, so
running it twice costs little.

**What it contains.** One row per original record, in file order. Every
original column (including extra columns) comes first, with values exactly as
uploaded. Then:

| Column | Content |
|---|---|
| `source_row` | Row of the record in the uploaded file (header = row 1) |
| `validation_status` | `VALID`, `WARNING` or `INVALID` |
| `issue_codes` | e.g. `NEGATIVE_RATE \| INVALID_NUMBER` |
| `issue_descriptions` | Plain-language explanation of each issue |
| `issue_severities` | `error` or `warning` for each issue |

Several issues share one cell, separated by ` | `, in the same order in all
three issue columns. `VALID` rows leave them empty.

**Format.** UTF-8 with a byte-order mark (so Excel shows characters correctly),
CRLF line endings, values quoted only when needed.

**CSV injection guard.** Spreadsheet programs run a cell that starts with `=`,
`+`, `-` or `@` as a formula. A text value that starts with one of these and is
not a number is written with a leading `'` so it is shown as text. Numbers such
as `-15` are never changed, so measurements are always preserved.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check: `{ "status": "ok", "service": "wellcheck-api", "timestamp": "..." }` |
| POST | `/api/validate` | Upload one CSV (multipart field `file`); returns JSON results |
| POST | `/api/reports` | Upload the same CSV; returns the CSV validation report |

### `POST /api/validate` response (shortened)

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

`rowNumber` is the row in the CSV file (header = row 1), matching the row
number a spreadsheet shows. `values` holds the original text exactly as
uploaded.

### Errors

Both upload endpoints return errors as
`{ "success": false, "error": { "code", "message" } }`:

| Status | Code | When |
|---|---|---|
| 400 | `NO_FILE` | No file in the `file` field |
| 400 | `INVALID_UPLOAD` | Wrong field name, more than one file, or malformed upload |
| 400 | `EMPTY_FILE` | The file is empty |
| 400 | `NO_DATA_ROWS` | Header row only |
| 413 | `FILE_TOO_LARGE` | Larger than 5 MB |
| 415 | `UNSUPPORTED_FILE_TYPE` | Not `.csv`, binary content, or not UTF-8 text (the MIME type is not trusted) |
| 422 | `MISSING_COLUMNS` | One or more required columns are missing (named in the message) |
| 422 | `DUPLICATE_COLUMNS` | A column name appears twice |
| 422 | `INVALID_CSV_STRUCTURE` | Rows with the wrong number of fields, unclosed quotes |
| 500 | `SERVER_ERROR` | Unexpected failure (details are logged on the server, never sent) |

## Project structure

```
wellcheck/
  package.json                 root scripts: install:all, dev, test, lint, build
  sample-data/                 synthetic CSV files
  docs/screenshots/            README images
  client/                      React + Vite frontend
    vite.config.js             dev proxy: /api -> http://localhost:3001
    src/
      App.jsx                  screen state: choose file -> validate -> results
      config.js                display-only: required columns, 5 MB limit
      rules.js                 display-only: rule letters (A to H) and names
      api/validationApi.js     calls the API, saves the report, maps errors
      components/
        AppHeader.jsx          title, API status lamp, version
        UploadPanel.jsx        drag and drop, browse, quick file checks
        EmptyState.jsx         what WellCheck does and the check register
        SummaryCards.jsx       status bar, record and issue readouts
        FlaggedRecordsTable.jsx  exceptions list; cards on phones
        ErrorMessage.jsx       alarm-style error banner
        SectionLabel.jsx       section headings
        icons.jsx              inline SVG icons and severity markers
  server/                      Node.js + Express backend
    src/
      server.js                starts the app on port 3001
      app.js                   builds the Express app, routes, error handler
      config/validationConfig.js  required columns, 50% threshold
      routes/                  healthRoutes, validationRoutes, reportRoutes
      middleware/upload.js     Multer: in memory, 5 MB, one file
      controllers/             validationController, reportController
      services/
        csvService.js          file-type check, parsing, structure checks
        validationService.js   runs all rules, classifies, summarises
      validators/
        requiredFields.js      rule A
        duplicateChecks.js     rule B
        dateChecks.js          rule C
        numericChecks.js       rules D to G
        productionChanges.js   rule H
      utils/
        httpError.js           error with HTTP status and user message
        reportGenerator.js     builds the CSV report
    test/                      node --test suites
```

**Responsibilities.** Routes map URLs to handlers. Controllers deal with HTTP
(request in, response out). Services hold the processing pipeline. Validators
each implement one group of rules as plain functions with no Express code, so
they are tested directly. The frontend only presents results.

## Interface design

The interface follows the principles of a high-performance HMI (ISA-101), the
style used for modern plant control screens:

- **Greyscale when normal.** Colour is reserved for abnormal states, so red and
  amber always mean "look here". A readout such as *Invalid* only turns red
  when its value is above zero.
- **Shape as well as colour.** Errors are marked with a red square and warnings
  with an amber triangle, so severity still reads for colour-blind users.
- **Values at fault are boxed** in the exceptions list, the way an HMI marks an
  abnormal measurement. Each issue shows its rule letter (A to H).
- **Monospace data** (IBM Plex Mono) so numbers line up; IBM Plex Sans for text.
- **Live API status lamp** in the header, from `GET /api/health` every 15 s.
- **Phone layout.** Below 760 px each flagged record becomes a labelled card,
  with no sideways scrolling.

## Testing

```bash
npm test
```

64 tests run with Node's built-in test runner. The validation engine is tested
independently of the interface, and the HTTP endpoints are tested with real
multipart uploads against the app on a random port.

| Brief requirement (section 11) | Covered in |
|---|---|
| 1 Valid CSV records | `validationService.test.js` |
| 2 Empty CSV | `csvService.test.js`, `validateRoute.test.js` |
| 3 Missing required columns | `csvService.test.js`, `validateRoute.test.js` |
| 4 Missing field values | `validationService.test.js` |
| 5 Duplicate well ID and test date | `validationService.test.js` |
| 6 Invalid date | `validationService.test.js` |
| 7 Invalid numeric values | `validationService.test.js` |
| 8 Negative production rates | `validationService.test.js` |
| 9 Zero oil production rate | `validationService.test.js` |
| 10 Negative flowing pressure | `validationService.test.js` |
| 11 Zero or negative choke size | `validationService.test.js` |
| 12 Production changes above 50% | `validationService.test.js` |
| 13 Production changes below 50% | `validationService.test.js` |
| 14 Multiple issues in one record | `validationService.test.js` |
| 15 Warning-only record stays WARNING | `validationService.test.js` |
| 16 Different wells not compared | `validationService.test.js` |
| 17 Chronological comparison | `validationService.test.js` |
| 18 Report preserves original measurements | `reportGenerator.test.js`, `reportRoute.test.js` |

Other suites cover file-type checks, size limits, malformed CSV, report
escaping and the CSV injection guard, and the health endpoint.

The frontend has no automated tests; it was checked in a browser at desktop and
phone sizes for every state (start, rejected file, results, report download,
backend unavailable).

## Limitations

- **Development setup only.** The Vite dev proxy connects the frontend to the
  API. A production deployment would need Express to serve `client/dist`, or a
  reverse proxy in front of both.
- **UTF-8 CSV only, up to 5 MB, one file at a time.**
- **No persistence.** Results exist only in the browser tab; refreshing the
  page clears them. Download the report to keep them.
- **The 50% threshold** is a screening assumption and is set in code, not in
  the interface.

## Future possibilities

Not part of v1.0, listed for a later version:

- Report export as Excel (`.xlsx`)
- Report export as Word (`.docx`)
- Report export as PDF
- Editing flagged values in the app and re-validating them, while the
  original upload stays unchanged
