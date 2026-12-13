import app from './app';
import { connectDB } from './config/db';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  try {
    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    app.listen(env.port, () => {
      console.log(`PulsePass API server running on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

void bootstrap();
