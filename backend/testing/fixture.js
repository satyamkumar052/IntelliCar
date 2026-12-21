import { once } from 'node:events';
import { mkdtemp, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApiServer } from '../http.js';

// The test harness never reads backend/.env or connects to an existing database.
export async function fixture() {
  const mongo = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  const storage = await mkdtemp(join(tmpdir(), 'intellicar-'));
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.UPLOAD_DIR = storage;
  process.env.AI_SERVICE_URL = process.env.TEST_AI_URL || 'http://127.0.0.1:1';
  process.env.GEOCODER_URL = 'http://127.0.0.1:1';
  delete process.env.GENAI_API_KEY;
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const { server, io } = createApiServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    storage,
    async close() {
      await io.close();
      await mongoose.disconnect();
      await mongo.stop();
      for (const file of await readdir(storage)) await unlink(join(storage, file));
      await rmdir(storage);
    },
  };
}
