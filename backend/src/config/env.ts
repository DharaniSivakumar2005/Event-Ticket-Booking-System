import dotenv from 'dotenv';

dotenv.config();

/**
 * Centralized environment configuration with safe test/development defaults.
 */
export const env = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/pulsepass_events',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-in-production-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminSignupCode: process.env.ADMIN_SIGNUP_CODE || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
};
