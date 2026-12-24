import 'dotenv/config';
import http from 'http';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';

import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { buildCorsOptions } from './middleware/security.js';
import { setupSocket } from './socket/index.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: buildCorsOptions(),
});

setupSocket(io, app);

const PORT = process.env.PORT || 5050;

let isShuttingDown = false;
async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, 'Shutting down Meridian API');

  io.close();
  server.close(async () => {
    try {
      await mongoose.connection.close();
      logger.info('Database connection closed');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error closing database connection');
      process.exit(1);
    }
  });

  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

connectDB().then(() => {
  server.listen(PORT, () => {
    logger.info({ port: PORT }, 'Meridian API listening');
  });
});
