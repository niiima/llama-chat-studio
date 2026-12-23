import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/chatAppDB';

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

// Whether MongoDB is meant to run on this computer.
export const isLocalDatabase =
  /^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\])[:/?]/i.test(
    `${MONGODB_URI}/`
  );

export async function dbConnect() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      // The default of 30 seconds is a long wait for "it is not running".
      serverSelectionTimeoutMS: isLocalDatabase ? 2000 : 5000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts);
  }
  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Kept, it would fail every later request, also once MongoDB runs.
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}
