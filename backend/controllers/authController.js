import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function profile(user, issueToken = false) {
  const { _id, name, email, phone, address, role } = user;
  const data = { _id, name, email, phone, address, role };
  if (issueToken) {
    data.token = jwt.sign({ id: _id, version: user.sessionVersion }, process.env.JWT_SECRET, { expiresIn: '7d' });
  }
  return { success: true, data };
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

const findEmail = email => User.findOne({ email }).collation({ locale: 'en', strength: 2 });
const invalid = (res, message) => res.status(400).json({ success: false, message });
const passwordError = 'Use at least 8 characters, an uppercase letter and a number, up to 72 bytes.';
const validPassword = value => typeof value === 'string' && value.length >= 8 &&
  Buffer.byteLength(value) <= 72 && /[A-Z]/.test(value) && /[0-9]/.test(value);

function checkDetails(body) {
  if ('name' in body && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100)) return 'Name must have 2 to 100 characters.';
  if ('phone' in body && (typeof body.phone !== 'string' || (body.phone && !/^\+?\d{7,15}$/.test(body.phone.replace(/\s/g, ''))))) return 'Enter a valid phone number.';
  if ('address' in body && (typeof body.address !== 'string' || body.address.length > 500)) return 'Enter a shorter address.';
}

export async function registerUser(req, res, next) {
  try {
    const { name, password, phone, address } = req.body;
    const email = normalizeEmail(req.body.email);
    if (!email || !name) return invalid(res, 'Enter your name and a valid email.');
    const error = checkDetails(req.body);
    if (error) return invalid(res, error);
    if (!validPassword(password)) return invalid(res, passwordError);
    if (await findEmail(email)) return res.status(409).json({ success: false, message: 'This email is already registered.' });
    const user = await User.create({ name, email, password, phone, address });
    res.status(201).json(profile(user, true));
  } catch (error) { next(error); }
}

export async function loginUser(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const user = email && await findEmail(email).select('+password');
    if (!user || !await user.matchPassword(req.body.password)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    res.json(profile(user, true));
  } catch (error) { next(error); }
}

export function getUserProfile(req, res) {
  res.json(profile(req.user));
}

export async function verifyPassword(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user || !await user.matchPassword(req.body.password)) {
      return res.status(401).json({ success: false, message: 'Incorrect password.' });
    }
    res.json({ success: true });
  } catch (error) { next(error); }
}

export async function updateUserProfile(req, res, next) {
  try {
    const error = checkDetails(req.body);
    if (error) return invalid(res, error);
    const user = await User.findById(req.user._id).select('+password');
    if (!user || req.user.sessionVersion !== user.sessionVersion) return res.sendStatus(401);
    const email = 'email' in req.body ? normalizeEmail(req.body.email) : user.email;
    if (!email) return invalid(res, 'Enter a valid email address.');
    const changingEmail = email !== user.email.toLowerCase();
    if (req.body.password || changingEmail) {
      if (!await user.matchPassword(req.body.currentPassword)) return invalid(res, 'Enter the correct current password.');
      if (changingEmail) {
        if (await findEmail(email)) return invalid(res, 'This email is already registered.');
        user.email = email;
      }
      if (req.body.password) {
        if (!validPassword(req.body.password)) return invalid(res, passwordError);
        user.password = req.body.password;
      }
    }
    for (const key of ['name', 'phone', 'address']) {
      if (key in req.body) user[key] = req.body[key].trim();
    }
    await user.save();
    res.json(profile(user, Boolean(req.body.password)));
  } catch (error) { next(error); }
}
