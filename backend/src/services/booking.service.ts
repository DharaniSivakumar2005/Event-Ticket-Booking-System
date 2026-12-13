import { Booking, IBooking } from '../models/Booking';
import { Event } from '../models/Event';
import { AppError } from '../utils/AppError';

/**
 * Books tickets for an upcoming event using a single conditional atomic seat reservation.
 * Releases reserved seats automatically if persisting the booking document fails.
 */
export async function bookEventTickets(
  userId: string,
  eventId: string,
  tickets: number
): Promise<IBooking> {
  const now = new Date();

  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      seatsAvailable: { $gte: tickets },
      date: { $gt: now },
    },
    { $inc: { seatsAvailable: -tickets } },
    { new: true }
  );

  if (!reservedEvent) {
    const existing = await Event.findById(eventId).lean();
    if (!existing) {
      throw new AppError('Event not found', 404);
    }
    if (existing.date <= now) {
      throw new AppError('Cannot book tickets for an event that has already started', 400);
    }
    throw new AppError(
      existing.seatsAvailable === 0
        ? 'This event is sold out'
        : `Only ${existing.seatsAvailable} seat(s) available`,
      400
    );
  }

  const totalPrice = Number((reservedEvent.price * tickets).toFixed(2));

  try {
    const booking = await Booking.create({
      user: userId,
      event: reservedEvent._id,
      tickets,
      totalPrice,
      bookedAt: new Date(),
      status: 'confirmed',
    });

    await booking.populate('event');
    return booking;
  } catch (error) {
    // Roll back reserved seats if booking creation fails
    await Event.updateOne(
      { _id: eventId },
      { $inc: { seatsAvailable: tickets } }
    );
    throw error;
  }
}

/**
 * Lists all bookings for the authenticated user with populated event details.
 */
export async function getUserBookings(userId: string): Promise<IBooking[]> {
  return Booking.find({ user: userId })
    .populate('event')
    .sort({ bookedAt: -1 });
}

/**
 * Cancels a confirmed booking owned by the user before the event starts.
 * Uses an atomic confirmed -> cancelled transition so seats are never returned twice.
 */
export async function cancelBooking(
  userId: string,
  bookingId: string
): Promise<IBooking> {
  const existingBooking = await Booking.findById(bookingId);
  if (!existingBooking) {
    throw new AppError('Booking not found', 404);
  }

  if (String(existingBooking.user) !== userId) {
    throw new AppError('You are not authorized to cancel this booking', 403);
  }

  if (existingBooking.status === 'cancelled') {
    throw new AppError('Booking is already cancelled', 409);
  }

  const event = await Event.findById(existingBooking.event).lean();
  if (event && event.date <= new Date()) {
    throw new AppError('Cannot cancel booking after the event has started', 400);
  }

  const cancelled = await Booking.findOneAndUpdate(
    { _id: bookingId, user: userId, status: 'confirmed' },
    { $set: { status: 'cancelled' } },
    { new: true }
  ).populate('event');

  if (!cancelled) {
    throw new AppError('Booking is already cancelled', 409);
  }

  await Event.updateOne(
    { _id: existingBooking.event },
    { $inc: { seatsAvailable: existingBooking.tickets } }
  );

  return cancelled;
}
