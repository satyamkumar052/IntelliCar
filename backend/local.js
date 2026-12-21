import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

if (process.env.NODE_ENV === 'production') throw new Error('Use npm start with configured MongoDB in production.');

const dbPath = fileURLToPath(new URL('./.local/db/', import.meta.url));
await mkdir(dbPath, { recursive: true, mode: 0o700 });
const mongo = await MongoMemoryServer.create({
  binary: { version: '7.0.24' },
  instance: { dbPath, ip: '127.0.0.1', storageEngine: 'wiredTiger' },
});

// Keep local development separate from configured services and uploaded records.
Object.assign(process.env, {
  INTELLICAR_LOCAL: '1',
  HOST: '127.0.0.1',
  PORT: '5000',
  MONGODB_URI: mongo.getUri('intellicar_local'),
  JWT_SECRET: randomBytes(48).toString('hex'),
  UPLOAD_DIR: fileURLToPath(new URL('./.local/uploads/', import.meta.url)),
  AI_SERVICE_URL: 'http://127.0.0.1:8000',
  SMTP_USER: '',
  SMTP_PASS: '',
  GENAI_API_KEY: '',
});

const { close } = await import('./server.js');
async function shutdown() {
  await close();
  await mongo.stop({ doCleanup: false });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
