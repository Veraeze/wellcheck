# WellCheck

**Well Test Data Quality Checker · MVP v1.0**

WellCheck validates well test data in CSV format against predefined data-quality
rules and reports errors and warnings before the data is used for engineering
analysis.

> Status: **Stage 2 (CSV upload and structure checks) complete.** The
> validation rules, results screen and report are not implemented yet.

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
      routes/           URL -> handler wiring
      middleware/
        upload.js       Multer: in-memory, 5 MB, one file
      controllers/
        validationController.js
      services/
        csvService.js   file-type check, CSV parsing, structure checks
      utils/
        httpError.js    error with HTTP status + user-facing message
    test/
  sample-data/
    well_tests_sample.csv   synthetic sample data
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
