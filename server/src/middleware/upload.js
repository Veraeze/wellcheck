import multer from 'multer'
import { HttpError } from '../utils/httpError.js'

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

// memoryStorage keeps the upload in a Buffer (req.file.buffer) instead of
// writing it to disk. The buffer is released once the request finishes.
const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
}).single('file')

// Wraps Multer so its errors become HttpErrors with user-friendly messages.
export function uploadCsv(req, res, next) {
  multerUpload(req, res, (err) => {
    if (!err) return next()

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new HttpError(413, 'FILE_TOO_LARGE', 'The file is larger than the 5 MB upload limit.'),
        )
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new HttpError(
            400,
            'INVALID_UPLOAD',
            'Upload exactly one CSV file in the "file" field.',
          ),
        )
      }
      return next(new HttpError(400, 'INVALID_UPLOAD', 'The upload could not be processed.'))
    }

    // Malformed multipart bodies and similar problems.
    return next(new HttpError(400, 'INVALID_UPLOAD', 'The upload could not be processed.'))
  })
}
