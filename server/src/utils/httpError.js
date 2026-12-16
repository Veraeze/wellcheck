// An error that knows which HTTP status and error code to send to the client.
// Services and middleware throw it; the error handler in app.js turns it into
// a JSON response. The message is written for the end user.
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
  }
}
