import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import carRoutes from './routes/cars.js';
import documentRoutes from './routes/documents.js';
import reminderRoutes from './routes/reminders.js';
import paymentRoutes from './routes/payments.js';
import locationRoutes from './routes/location.js';
import adminRoutes from './routes/admin.js';
import chatRoutes from './routes/chat.js';
import forumRoutes from './routes/forum.js';
import { protect } from './middleware/authMiddleware.js';
import axios from 'axios';

export function clientOrigins(env) {
  // Only this API host is paired with the existing Render frontend.
  const defaults = env.RENDER_EXTERNAL_HOSTNAME === 'intellicar.onrender.com'
    ? 'https://intellicarr.onrender.com'
    : 'http://localhost:5173,http://127.0.0.1:5173';
  return (env.CLIENT_ORIGIN || defaults).split(',')
    .map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean);
}

export const allowedOrigins = clientOrigins(process.env);

const app = express();
app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000 }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ ready: connected });
});
app.get('/', (req, res) => res.json({ service: 'IntelliCar API' }));

app.use('/api/auth', authRoutes);
app.use('/api/cars', carRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/forum', forumRoutes);

app.post('/api/recommend', protect, async (req, res) => {
  try {
    const base = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
    const { data } = await axios.post(base + '/api/recommend', req.body, { timeout: 15000 });
    if (!Array.isArray(data?.recommendations)) throw new Error('Invalid recommendation response');
    res.json(data);
  } catch (error) {
    if (error.response?.status === 422) return res.status(400).json({ message: 'Check the selected preferences.' });
    res.status(503).json({ message: 'Car matching is temporarily unavailable. Please try again later.' });
  }
});

app.use((req, res) => res.status(404).json({ success: false, message: 'Resource not found.' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError || err.code === 'INVALID_UPLOAD') {
    const large = err.code === 'LIMIT_FILE_SIZE';
    return res.status(large ? 413 : 400).json({ success: false, message: 'Choose a JPEG, PNG, or PDF up to 5 MB.' });
  }
  if (err.code === 11000) return res.status(409).json({ success: false, message: 'That record already exists.' });
  if (['ValidationError', 'CastError'].includes(err.name) || err.status === 400) {
    return res.status(400).json({ success: false, message: 'Check the submitted values.' });
  }
  if (err.status === 413) return res.status(413).json({ success: false, message: 'Request too large.' });
  console.error('API request failed:', err.name);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
});

export default app;
