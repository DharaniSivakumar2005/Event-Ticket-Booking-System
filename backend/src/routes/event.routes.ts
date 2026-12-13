import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { EVENT_CATEGORIES } from '../models/Event';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from '../services/event.service';
import { bookEventTickets } from '../services/booking.service';

const router = Router();

const objectIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid event ID'),
});

const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(2, 'Event name is required').max(150),
  venue: z.string().trim().min(2, 'Venue is required').max(150),
  category: z.enum(EVENT_CATEGORIES),
  date: z.coerce.date({ invalid_type_error: 'Valid date and time is required' }),
  price: z.coerce.number().min(0, 'Price cannot be negative'),
  seatsAvailable: z
    .number()
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const searchQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z
    .preprocess((val) => (val === '' ? undefined : val), z.enum(EVENT_CATEGORIES).optional()),
  from: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.coerce.date({ invalid_type_error: 'Invalid from date' }).optional()
  ),
  to: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.coerce.date({ invalid_type_error: 'Invalid to date' }).optional()
  ),
  minPrice: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.coerce.number().min(0).optional()
  ),
  maxPrice: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.coerce.number().min(0).optional()
  ),
});

const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'Seats to add must be at least 1'),
});

const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a whole number' })
    .int('Tickets must be a whole number')
    .min(1, 'Must book at least 1 ticket'),
});

// All event endpoints require a valid JWT
router.use(authenticate);

// Registered BEFORE /:id so "/search" is never treated as an event ID
router.get(
  '/search',
  validate({ query: searchQuerySchema }),
  asyncHandler(async (req, res) => {
    const events = await searchEvents(req.query);
    res.status(200).json(events);
  })
);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const events = await listUpcomingEvents();
    res.status(200).json(events);
  })
);

router.get(
  '/:id',
  validate({ params: objectIdParamsSchema }),
  asyncHandler(async (req, res) => {
    const event = await getEventById(String(req.params.id));
    res.status(200).json(event);
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate({ body: createEventSchema }),
  asyncHandler(async (req, res) => {
    const event = await createEvent(req.body);
    res.status(201).json(event);
  })
);

router.put(
  '/:id',
  requireRole('admin'),
  validate({ params: objectIdParamsSchema, body: updateEventSchema }),
  asyncHandler(async (req, res) => {
    const updated = await updateEvent(String(req.params.id), req.body);
    res.status(200).json(updated);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  validate({ params: objectIdParamsSchema }),
  asyncHandler(async (req, res) => {
    await deleteEvent(String(req.params.id));
    res.status(200).json({ message: 'Event deleted successfully' });
  })
);

router.post(
  '/:id/add-seats',
  requireRole('admin'),
  validate({ params: objectIdParamsSchema, body: addSeatsSchema }),
  asyncHandler(async (req, res) => {
    const updated = await addEventSeats(String(req.params.id), req.body.seats);
    res.status(200).json(updated);
  })
);

router.post(
  '/:id/book',
  validate({ params: objectIdParamsSchema, body: bookTicketsSchema }),
  asyncHandler(async (req, res) => {
    const booking = await bookEventTickets(
      req.user!.userId,
      String(req.params.id),
      req.body.tickets
    );
    res.status(201).json(booking);
  })
);

export default router;
