import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';

describe('Auth API (/api/auth)', () => {
  describe('POST /api/auth/register', () => {
    it('registers a standard user with hashed password and returns JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.password).toBeUndefined();

      // Verify password stored in DB is bcrypt-hashed, not plaintext
      const usersCol = mongoose.connection.collection('users');
      const stored = await usersCol.findOne({ email: 'alice@example.com' });
      expect(stored).not.toBeNull();
      expect(stored?.password).not.toBe('Password123!');
      expect(stored?.password).toMatch(/^\$2[aby]\$/);
    });

    it('registers an admin user only when valid ADMIN_SIGNUP_CODE is supplied', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
        adminCode: process.env.ADMIN_SIGNUP_CODE,
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.role).toBe('admin');
    });

    it('rejects registration with an invalid adminCode (403)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Fake Admin',
        email: 'fakeadmin@example.com',
        password: 'Password123!',
        adminCode: 'WRONG-CODE',
      });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/admin/i);
    });

    it('rejects duplicate email registration (409)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/email/i);
    });

    it('validates required fields and password strength (400)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBeTruthy();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPass123!',
      });
    });

    it('logs in an existing user with valid credentials and returns JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'SecretPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'user',
      });
    });

    it('returns the exact same 401 error message for wrong email and wrong password', async () => {
      const wrongEmailRes = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'SecretPass123!',
      });

      const wrongPassRes = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(wrongEmailRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(wrongEmailRes.body.message).toBe(wrongPassRes.body.message);
      expect(wrongEmailRes.body.message).toBe('Invalid email or password');
    });

    it('validates login input (400)', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
    });
  });
});
