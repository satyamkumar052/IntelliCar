import { createServer } from 'node:http';
import { Server } from 'socket.io';
import app, { allowedOrigins } from './app.js';
import { authenticate } from './middleware/authMiddleware.js';

export function createApiServer() {
  const server = createServer(app);
  const io = new Server(server, { cors: { origin: allowedOrigins } });
  io.use(async (socket, next) => {
    try {
      const session = await authenticate(socket.handshake.auth?.token);
      if (!session) return next(new Error('Please log in again.'));
      const timer = setTimeout(() => socket.disconnect(true), Math.max(0, session.expires - Date.now()));
      socket.once('disconnect', () => clearTimeout(timer));
      next();
    } catch {
      next(new Error('Unable to check session.'));
    }
  });
  app.set('io', io);
  return { server, io };
}
