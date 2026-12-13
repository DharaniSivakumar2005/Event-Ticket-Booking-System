import mongoose from 'mongoose';

/**
 * Connects Mongoose to the configured MongoDB database.
 */
export async function connectDB(uri: string): Promise<void> {
  await mongoose.connect(uri);
}

/**
 * Gracefully closes the active Mongoose connection.
 */
export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
