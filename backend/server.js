import 'dotenv/config';
import { createApiServer } from './http.js';
import mongoose from 'mongoose';
import startCronJobs from './jobs/reminderCron.js';

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET || process.env.JWT_SECRET === 'supersecretjwtkey_change_in_production') {
  throw new Error('Set MONGODB_URI and a private JWT_SECRET in backend/.env before starting IntelliCar.');
}

const port = process.env.PORT || 5000;
const { server, io } = createApiServer();

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
} catch {
  console.error('MongoDB connection failed. Check MONGODB_URI and network access.');
  process.exit(1);
}
server.listen(port, process.env.HOST, () => console.log('IntelliCar API listening on port ' + port));
const job = startCronJobs();
export async function close() {
  await job.stop();
  await io.close();
  await mongoose.disconnect();
}
if (process.env.INTELLICAR_LOCAL !== '1') {
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}
