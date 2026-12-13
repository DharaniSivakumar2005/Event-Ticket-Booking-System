import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { cancelBooking, getUserBookings } from '../services/booking.service';

const router = Router();

const bookingIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid booking ID'),
});

router.use(authenticate);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const bookings = await getUserBookings(req.user!.userId);
    res.status(200).json(bookings);
  })
);

router.post(
  '/:id/cancel',
  validate({ params: bookingIdParamsSchema }),
  asyncHandler(async (req, res) => {
    const cancelled = await cancelBooking(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json(cancelled);
  })
);

export default router;
