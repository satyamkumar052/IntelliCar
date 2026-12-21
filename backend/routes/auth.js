import express from 'express';
import rateLimit from 'express-rate-limit';
import { registerUser, loginUser, getUserProfile, updateUserProfile, verifyPassword } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
const router = express.Router();
const limit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
});

router.post('/register', limit, registerUser);
router.post('/login', limit, loginUser);
router.get('/me', protect, getUserProfile);
router.put('/profile', protect, limit, updateUserProfile);
router.post('/verify-password', protect, limit, verifyPassword);
export default router;
