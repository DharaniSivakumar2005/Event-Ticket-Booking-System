import dns from 'node:dns';
import mongoose from 'mongoose';

/**
 * Connects Mongoose to the configured MongoDB database.
 * Falls back to public DNS resolvers for mongodb+srv:// URIs if the local
 * resolver refuses Node's c-ares SRV lookups (common on Windows).
 */
export async function connectDB(uri: string): Promise<void> {
  try {
    await mongoose.connect(uri);
  } catch (error) {
    const isSrvLookupFailure =
      uri.startsWith('mongodb+srv://') &&
      error instanceof Error &&
      (error.message.includes('querySrv') ||
        (error as NodeJS.ErrnoException).syscall === 'querySrv');

    if (!isSrvLookupFailure) {
      throw error;
    }

    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(uri);
  }
}

/**
 * Gracefully closes the active Mongoose connection.
 */
export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
