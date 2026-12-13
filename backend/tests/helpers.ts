import request from 'supertest';
import app from '../src/app';

export interface AuthSession {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: 'user' | 'admin';
  };
}

export async function createUserSession(
  overrides: { name?: string; email?: string; password?: string; isAdmin?: boolean } = {}
): Promise<AuthSession> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const payload: Record<string, string> = {
    name: overrides.name || `Test ${overrides.isAdmin ? 'Admin' : 'User'}`,
    email: overrides.email || `user-${unique}@example.com`,
    password: overrides.password || 'Password123!',
  };

  if (overrides.isAdmin) {
    payload.adminCode = process.env.ADMIN_SIGNUP_CODE || 'TEST-ADMIN-CODE';
  }

  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`Failed to create test session: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body as AuthSession;
}

export function futureIsoDate(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function pastIsoDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}
