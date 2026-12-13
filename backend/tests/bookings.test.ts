import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { Event } from '../src/models/Event';
import { createUserSession, futureIsoDate, pastIsoDate } from './helpers';

describe('Bookings API & Business Rules', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  beforeEach(async () => {
    const admin = await createUserSession({ isAdmin: true, email: 'admin@book.test' });
    const user = await createUserSession({ isAdmin: false, email: 'alice@book.test' });
    const other = await createUserSession({ isAdmin: false, email: 'bob@book.test' });
    adminToken = admin.token;
    userToken = user.token;
    otherUserToken = other.token;
  });

  async function createUpcomingEvent(overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `BK-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: 'Aurora Synth Festival',
        venue: 'Skyline Dome',
        category: 'concert',
        date: futureIsoDate(7),
        price: 50,
        seatsAvailable: 10,
        ...overrides,
      });
    return res.body;
  }

  describe('Authentication', () => {
    it('rejects unauthenticated booking requests (401)', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      expect((await request(app).post(`/api/events/${id}/book`).send({ tickets: 1 })).status).toBe(401);
      expect((await request(app).get('/api/bookings/me')).status).toBe(401);
      expect((await request(app).post(`/api/bookings/${id}/cancel`)).status).toBe(401);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and locks totalPrice at booking time', async () => {
      const event = await createUpcomingEvent({ price: 50, seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.tickets).toBe(3);
      expect(bookRes.body.totalPrice).toBe(150);
      expect(bookRes.body.status).toBe('confirmed');
      expect(bookRes.body.bookedAt).toBeTruthy();

      // Verify seatsAvailable decreased
      const eventAfter = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(7);

      // Admin updates event price later -> booking totalPrice remains 150
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ price: 120 });

      const myRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body).toHaveLength(1);
      expect(myRes.body[0].totalPrice).toBe(150);
      expect(myRes.body[0].event.name).toBe('Aurora Synth Festival');
      expect(myRes.body[0].event.price).toBe(120);
    });

    it('rejects invalid ticket counts (0, negative, float) without modifying seats (400)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 8 });

      for (const badTickets of [0, -2, 1.5, 'two']) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: badTickets });
        expect(res.status).toBe(400);
      }

      const eventAfter = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(8);
    });

    it('rejects booking when requested tickets exceed seatsAvailable without modifying seats (400)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 4 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/seat/i);

      const eventAfter = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(4);
    });

    it('rejects booking a past event (400)', async () => {
      const pastEvent = await createUpcomingEvent({
        date: pastIsoDate(1),
        seatsAvailable: 20,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/started|past/i);

      const eventAfter = await request(app)
        .get(`/api/events/${pastEvent.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(20);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post(`/api/events/${missingId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/event not found/i);
    });

    it('releases reserved seats if booking creation fails unexpectedly', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });
      const { Booking } = await import('../src/models/Booking');
      const createSpy = jest
        .spyOn(Booking, 'create')
        .mockRejectedValueOnce(new Error('Simulated DB write failure'));

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      createSpy.mockRestore();

      expect(res.status).toBe(500);
      const eventAfter = await Event.findById(event.id).lean();
      expect(eventAfter?.seatsAvailable).toBe(10);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event details populated', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 20 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 3 });

      const aliceRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(aliceRes.status).toBe(200);
      expect(aliceRes.body).toHaveLength(1);
      expect(aliceRes.body[0].tickets).toBe(2);
      expect(aliceRes.body[0].event.venue).toBe('Skyline Dome');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel before event starts and returns seats', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.status).toBe('cancelled');

      const eventAfter = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(10);
    });

    it('forbids another user from cancelling someone else booking (403)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(cancelRes.status).toBe(403);
    });

    it('rejects cancelling an already cancelled booking (409)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancel.status).toBe(409);

      const eventAfter = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventAfter.body.seatsAvailable).toBe(10);
    });

    it('rejects cancellation once the event has started (400)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      // Move event date into the past to simulate event having started
      await Event.findByIdAndUpdate(event.id, { date: new Date(pastIsoDate(1)) });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.message).toMatch(/started/i);
    });

    it('returns 404 when cancelling a non-existent booking', async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post(`/api/bookings/${missingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/booking not found/i);
    });
  });

  describe('Concurrency Safety', () => {
    it('never oversells seats under concurrent booking requests', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 5 });

      const attempts = Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 })
      );

      const responses = await Promise.all(attempts);
      const succeeded = responses.filter((r) => r.status === 201);
      const rejected = responses.filter((r) => r.status === 400);

      expect(succeeded).toHaveLength(5);
      expect(rejected).toHaveLength(5);

      const eventAfter = await Event.findById(event.id).lean();
      expect(eventAfter?.seatsAvailable).toBe(0);
    });

    it('returns seats only once under concurrent cancellation requests', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      const cancelAttempts = Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookRes.body.id}/cancel`)
          .set('Authorization', `Bearer ${userToken}`)
      );

      const responses = await Promise.all(cancelAttempts);
      const succeeded = responses.filter((r) => r.status === 200);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(succeeded).toHaveLength(1);
      expect(conflicts).toHaveLength(4);

      const eventAfter = await Event.findById(event.id).lean();
      expect(eventAfter?.seatsAvailable).toBe(10);
    });
  });
});
