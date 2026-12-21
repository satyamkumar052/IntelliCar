import express from 'express';
import { sendMessage, getThread } from '../controllers/chat.controller.js';

import { protect } from '../middleware/authMiddleware.js';
const router = express.Router();

router.use(protect);
router.post('/', sendMessage);
router.get('/:threadId', getThread);

export default router;
