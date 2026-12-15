# WellCheck

**Well Test Data Quality Checker · MVP v1.0**

WellCheck validates well test data in CSV format against predefined data-quality
rules and reports errors and warnings before the data is used for engineering
analysis.

> Status: **Stage 1 (project setup) complete.** CSV upload, validation and
> reporting are not implemented yet.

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
      routes/
        healthRoutes.js GET /api/health
    test/
      health.test.js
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
