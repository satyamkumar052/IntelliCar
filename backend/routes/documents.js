import express from 'express';
import { uploadDocument, getDocuments, getFile, updateExpiry, deleteDocument } from '../controllers/documentController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';

const router = express.Router();
router.use(protect);
router.get('/', getDocuments);
router.get('/:id/file', getFile);
router.get('/:carId', getDocuments);
router.post('/:carId', upload.single('file'), uploadDocument);
router.patch('/:id', updateExpiry);
router.delete('/:id', deleteDocument);
export default router;
