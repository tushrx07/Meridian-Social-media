import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

let memoryServer = null;
let listenersAttached = false;

export function isInMemoryDB() {
  return Boolean(memoryServer);
}

export function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    logger.info('Mongoose connection active');
  });
  mongoose.connection.on('reconnected', () => {
    logger.info('Mongoose reconnected to MongoDB');
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('Mongoose disconnected from MongoDB');
  });
  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'Mongoose connection error');
  });
}

async function connectWithRetry(uri, maxRetries = 5) {
  const options = {
    autoIndex: true,
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    heartbeatFrequencyMS: 10000,
    retryWrites: true,
  };

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const conn = await mongoose.connect(uri, options);
      logger.info(
        { host: conn.connection.host, database: conn.connection.name, attempt },
        'MongoDB connected'
      );
      return conn;
    } catch (err) {
      const isLast = attempt === maxRetries;
      logger.error(
        { err: err.message, attempt, maxRetries },
        isLast ? 'MongoDB connection failed after all retries' : 'MongoDB connection attempt failed; retrying'
      );
      if (isLast) throw err;
      const delayMs = Math.min(1000 * 2 ** (attempt - 1), 16000);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return null;
}

export async function connectDB() {
  let uri = process.env.MONGODB_URI?.trim();

  mongoose.set('strictQuery', true);
  attachConnectionListeners();

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      logger.error('MONGODB_URI is required in production');
      process.exit(1);
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'meridian_social' },
    });
    uri = memoryServer.getUri();
    logger.info('Started embedded in-memory MongoDB for local development');
  }

  try {
    return await connectWithRetry(uri, process.env.NODE_ENV === 'test' ? 1 : 5);
  } catch (err) {
    logger.error({ err }, 'MongoDB connection failed');
    process.exit(1);
  }
}

export async function disconnectDB() {
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
