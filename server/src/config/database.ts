import mongoose from 'mongoose';
import { env } from './env.js';

let connectPromise: Promise<boolean> | null = null;
let lastConnectionError: string | null = null;
let loggedNoUri = false;
let mockDisconnected = false;

/**
 * Allows tests to simulate an unconfigured or disconnected database state.
 */
export const setDatabaseMockDisconnected = (disconnected: boolean): void => {
  mockDisconnected = disconnected;
};

/**
 * Checks whether Mongoose currently has an active, ready MongoDB connection.
 */
export const isDatabaseConnected = (): boolean => {
  if (mockDisconnected) return false;
  return mongoose.connection.readyState === 1;
};

/**
 * Returns the latest non-sensitive connection error summary if MongoDB failed to connect.
 */
export const getDatabaseError = (): string | null => lastConnectionError;

/**
 * Connects to MongoDB when MONGODB_URI is configured.
 * Falls back gracefully to local disk persistence if omitted or unreachable so
 * existing API routes remain available.
 */
export const connectDatabase = async (): Promise<boolean> => {
  if (mockDisconnected) return false;
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  const uri = env.MONGODB_URI?.trim();
  if (!uri) {
    lastConnectionError = null;
    if (!loggedNoUri) {
      loggedNoUri = true;
      console.log('[Database] MONGODB_URI not set — using local persistent project store');
    }
    return false;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      });
      lastConnectionError = null;
      console.log('[Database] Connected to MongoDB successfully');
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      lastConnectionError = msg;
      console.warn(`[Database] MongoDB unavailable (${msg}) — falling back to local persistent project store`);
      return false;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
};

/**
 * Cleanly closes the Mongoose connection on process shutdown or test teardown.
 */
export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
