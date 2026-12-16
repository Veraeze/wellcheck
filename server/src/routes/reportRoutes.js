import { Router } from 'express'
import { uploadCsv } from '../middleware/upload.js'
import { createReport } from '../controllers/reportController.js'

const router = Router()

router.post('/', uploadCsv, createReport)

export default router
