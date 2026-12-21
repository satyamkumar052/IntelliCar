import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export async function authenticate(token) {
  if (typeof token !== 'string' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  if (!mongoose.isObjectIdOrHexString(payload.id) || !Number.isFinite(payload.exp)) return null;
  const user = await User.findById(payload.id).select('-password');
  if (!user || user.sessionVersion !== (payload.version ?? 0)) return null;
  return { user, expires: payload.exp * 1000 };
}

export async function protect(req, res, next) {
  try {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    const session = await authenticate(token);
    if (!session) return res.status(401).json({ success: false, code: 'SESSION_INVALID', message: 'Please log in again.' });
    req.user = session.user;
    next();
  } catch (error) {
    next(error);
  }
}
