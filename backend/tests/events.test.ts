import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { createUserSession, futureIsoDate, pastIsoDate } from './helpers';

describe('Events API (/api/events)', () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    const admin = await createUserSession({ isAdmin: true, email: 'admin@events.test' });
    const user = await createUserSession({ isAdmin: false, email: 'user@events.test' });
    adminToken = admin.token;
    userToken = user.token;
  });

  const sampleEvent = (overrides: Record<string, unknown> = {}) => ({
    eventCode: 'EVT-2026-001',
    name: 'Neon Symphony Live',
    venue: 'Grand Arena',
    category: 'concert',
    date: futureIsoDate(10),
    price: 75,
    seatsAvailable: 120,
    ...overrides,
  });

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated requests to GET /api/events with 401', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('forbids non-admin users from creating, updating, deleting, or adding seats (403)', async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEvent());
      expect(createRes.status).toBe(403);

      const updateRes = await request(app)
        .put(`/api/events/${fakeId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(updateRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${fakeId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(deleteRes.status).toBe(403);

      const addSeatsRes = await request(app)
        .post(`/api/events/${fakeId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(addSeatsRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows admin to create an event and returns 201', async () => {
      const payload = sampleEvent();
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.id).toEqual(expect.any(String));
      expect(res.body.eventCode).toBe(payload.eventCode);
      expect(res.body.name).toBe(payload.name);
      expect(res.body.venue).toBe(payload.venue);
      expect(res.body.category).toBe('concert');
      expect(res.body.price).toBe(75);
      expect(res.body.seatsAvailable).toBe(120);
    });

    it('rejects creating an event with duplicate eventCode (409)', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'DUP-CODE-1' }));

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'DUP-CODE-1', name: 'Another Show' }));

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/code/i);
    });

    it('rejects invalid category, negative price, or non-integer seats (400)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(
          sampleEvent({
            category: 'webinar',
            price: -10,
            seatsAvailable: 12.5,
          })
        );

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events ordered soonest first', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'PAST-1', name: 'Old Show', date: pastIsoDate(2) }));

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'LATER-1', name: 'Later Show', date: futureIsoDate(20) }));

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'SOON-1', name: 'Soon Show', date: futureIsoDate(2) }));

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].eventCode).toBe('SOON-1');
      expect(res.body[1].eventCode).toBe('LATER-1');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const events = [
        sampleEvent({
          eventCode: 'SRCH-1',
          name: 'C++ & Rust (Live) Conf',
          venue: 'Metro Convention Hall',
          category: 'conference',
          date: futureIsoDate(5),
          price: 150,
        }),
        sampleEvent({
          eventCode: 'SRCH-2',
          name: 'Midnight Jazz Quartet',
          venue: 'Blue Note Theatre',
          category: 'concert',
          date: futureIsoDate(12),
          price: 60,
        }),
        sampleEvent({
          eventCode: 'SRCH-3',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'sports',
          date: futureIsoDate(25),
          price: 220,
        }),
      ];

      for (const ev of events) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(ev);
      }
    });

    it('matches /search route before /:id and supports case-insensitive partial search with escaped regex characters', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ name: 'c++ & rust (live)' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe('SRCH-1');
    });

    it('filters by venue, category, date range, and price range', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({
          venue: 'blue note',
          category: 'concert',
          minPrice: '50',
          maxPrice: '100',
          from: futureIsoDate(1),
          to: futureIsoDate(15),
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].eventCode).toBe('SRCH-2');
    });

    it('returns empty array when no events match filters', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '500' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('GET /api/events/:id, PUT /api/events/:id, DELETE /api/events/:id', () => {
    it('fetches single event, updates keeping its own code, rejects colliding code, and deletes', async () => {
      const created1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'CODE-A', name: 'Event A' }));
      const created2 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'CODE-B', name: 'Event B' }));

      const id1 = created1.body.id;

      // Get by ID
      const getRes = await request(app)
        .get(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.eventCode).toBe('CODE-A');

      // Update keeping same code -> allowed
      const sameCodeRes = await request(app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-A', name: 'Event A Updated', price: 99 });
      expect(sameCodeRes.status).toBe(200);
      expect(sameCodeRes.body.name).toBe('Event A Updated');
      expect(sameCodeRes.body.price).toBe(99);

      // Update using another event's code -> 409
      const dupCodeRes = await request(app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: created2.body.eventCode });
      expect(dupCodeRes.status).toBe(409);

      // Delete
      const delRes = await request(app)
        .delete(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const afterDel = await request(app)
        .get(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(afterDel.status).toBe(404);
    });

    it('returns 404 when updating or deleting a non-existent event', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();

      const updRes = await request(app)
        .put(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost' });
      expect(updRes.status).toBe(404);
      expect(updRes.body.message).toMatch(/event not found/i);

      const delRes = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(404);
      expect(delRes.body.message).toMatch(/event not found/i);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('atomically increments seatsAvailable for whole number >= 1', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'SEAT-1', seatsAvailable: 20 }));

      const res = await request(app)
        .post(`/api/events/${created.body.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(70);
    });

    it('rejects non-integer, zero, or negative seat additions (400)', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'SEAT-2', seatsAvailable: 20 }));

      for (const badSeats of [0, -5, 2.5, 'ten']) {
        const res = await request(app)
          .post(`/api/events/${created.body.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: badSeats });
        expect(res.status).toBe(400);
      }
    });

    it('returns 404 when adding seats to a missing event', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post(`/api/events/${missingId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/event not found/i);
    });
  });
});
