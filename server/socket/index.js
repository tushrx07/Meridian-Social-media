import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getJwtSecret } from '../middleware/auth.js';

export function setupSocket(io, app) {
  const onlineUsers = new Map(); // userId -> Set<socketId>

  function emitToUser(userId, event, payload) {
    const sockets = onlineUsers.get(String(userId));
    if (!sockets) return;
    for (const sid of sockets) {
      io.to(sid).emit(event, payload);
    }
  }

  app.set('io', io);
  app.set('onlineUsers', onlineUsers);
  app.set('emitToUser', emitToUser);

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.cookie
          ?.split(';')
          .map((c) => c.trim())
          .find((c) => c.startsWith('meridian_token='))
          ?.split('=')[1];

      if (!token) return next(new Error('Unauthorized'));
      const decoded = jwt.verify(token, getJwtSecret());
      socket.userId = String(decoded.id);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() }).catch(() => {});
    io.emit('presence:update', { onlineIds: Array.from(onlineUsers.keys()) });

    socket.on('typing:start', ({ conversationId, recipientId }) => {
      if (!recipientId) return;
      emitToUser(recipientId, 'typing:start', { conversationId, userId });
    });

    socket.on('typing:stop', ({ conversationId, recipientId }) => {
      if (!recipientId) return;
      emitToUser(recipientId, 'typing:stop', { conversationId, userId });
    });

    socket.on('disconnect', async () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeen: new Date(),
          }).catch(() => {});
        }
      }
      io.emit('presence:update', { onlineIds: Array.from(onlineUsers.keys()) });
    });
  });
}
