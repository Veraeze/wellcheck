import express from 'express'
import healthRoutes from './routes/healthRoutes.js'

// Builds and configures the Express app without starting a server.
// server.js starts it; tests import it directly and listen on a random port.
export function createApp() {
  const app = express()

  app.use(express.json())

  app.use('/api/health', healthRoutes)

  // Unknown /api routes get a JSON 404 instead of Express's default HTML page.
  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint not found.' })
  })

  // Last-resort error handler: log the details on the server, but never
  // send stack traces to the user.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err)
    res
      .status(500)
      .json({ success: false, error: 'An unexpected server error occurred.' })
  })

  return app
}
