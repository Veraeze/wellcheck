import { Router } from 'express'
import { uploadCsv } from '../middleware/upload.js'
import { validateCsv } from '../controllers/validationController.js'

const router = Router()

router.post('/', uploadCsv, validateCsv)

export default router
