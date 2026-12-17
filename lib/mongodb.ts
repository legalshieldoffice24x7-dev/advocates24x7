import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose | null> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__mongooseCache) {
  globalThis.__mongooseCache = cached;
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

/**
 * Establishes and caches a Mongoose connection on `globalThis` so Next.js dev HMR
 * and serverless API routes reuse the same connection pool without spawning
 * duplicate sockets.
 *
 * Returns `null` (without throwing) when `MONGODB_URI` is unset or unreachable,
 * allowing callers to fall back cleanly to the local server store (`app-store.ts`).
 */
export async function connectMongo(): Promise<typeof mongoose | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return null;
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      })
      .then((instance) => instance)
      .catch((err) => {
        // Clear cached promise so subsequent requests can retry once MongoDB recovers
        cached.promise = null;
        console.warn('MongoDB connection unavailable, using server store fallback:', err);
        return null;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
