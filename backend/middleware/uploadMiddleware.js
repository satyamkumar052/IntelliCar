import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { open } from 'node:fs/promises';
import { prepareUploads } from '../utils/files.js';

const formats = {
  '.jpg': ['image/jpeg', 'ffd8ff'],
  '.jpeg': ['image/jpeg', 'ffd8ff'],
  '.png': ['image/png', '89504e470d0a1a0a'],
  '.pdf': ['application/pdf', '255044462d'],
};
const extension = file => path.extname(file.originalname).toLowerCase();

export async function matchesFormat(file) {
  const handle = await open(file.path, 'r');
  try {
    const bytes = Buffer.alloc(8);
    await handle.read(bytes);
    return bytes.toString('hex').startsWith(formats[extension(file)][1]);
  } finally {
    await handle.close();
  }
}

export default multer({
  storage: multer.diskStorage({
    destination(req, file, done) {
      prepareUploads().then(dir => done(null, dir), done);
    },
    filename(req, file, done) {
      done(null, randomUUID() + extension(file));
    },
  }),
  limits: { fileSize: 5_000_001, files: 1, fields: 3, fieldSize: 256, parts: 5 },
  fileFilter(req, file, done) {
    if (formats[extension(file)]?.[0] !== file.mimetype) {
      return done(Object.assign(new Error('Invalid format'), { code: 'INVALID_UPLOAD' }));
    }
    done(null, true);
  },
});
