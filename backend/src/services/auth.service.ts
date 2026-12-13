import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { UserRole } from '../types/express';

const SALT_ROUNDS = 10;
// Pre-computed bcrypt hash used to keep login timing uniform when email is unknown
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8lM7v9S5r3k1n0p2q4r6s8t0u2v4w6';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  adminCode?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
}

function signAuthToken(user: { id: string; email: string; role: UserRole }): string {
  const secret = process.env.JWT_SECRET || 'dev-only-change-in-production-secret';
  const expiresIn = (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'];

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    secret,
    { expiresIn }
  );
}

/**
 * Registers a new user or admin (when valid server-side ADMIN_SIGNUP_CODE is provided).
 */
export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  const normalizedEmail = input.email.trim().toLowerCase();

  let role: UserRole = 'user';
  const suppliedCode = input.adminCode?.trim();
  if (suppliedCode) {
    const serverAdminCode = process.env.ADMIN_SIGNUP_CODE?.trim();
    if (!serverAdminCode || suppliedCode !== serverAdminCode) {
      throw new AppError('Invalid admin signup code', 403);
    }
    role = 'admin';
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);
  const created = await User.create({
    name: input.name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role,
  });

  const userDto = {
    id: String(created._id),
    name: created.name,
    email: created.email,
    role: created.role,
  };

  return {
    token: signAuthToken(userDto),
    user: userDto,
  };
}

/**
 * Authenticates an existing user and issues a JWT.
 * Returns the exact same error message whether the email or password is wrong.
 */
export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    await bcrypt.compare(input.password, DUMMY_BCRYPT_HASH);
    throw new AppError('Invalid email or password', 401);
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401);
  }

  const userDto = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };

  return {
    token: signAuthToken(userDto),
    user: userDto,
  };
}
