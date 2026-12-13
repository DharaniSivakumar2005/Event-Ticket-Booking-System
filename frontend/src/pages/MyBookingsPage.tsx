import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Ticket, XCircle } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { useToast } from '../context/ToastContext';
import { BookingItem } from '../types';
import {
  canCancelBooking,
  formatCurrency,
  formatEventDateTime,
  getCategoryMeta,
} from '../utils/eventHelpers';

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingTarget, setCancellingTarget] = useState<BookingItem | null>(
    null
  );
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<BookingItem[]>('/bookings/me');
      setBookings(data);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to load bookings';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancellingTarget) return;
    setCancelling(true);
    try {
      const updated = await apiRequest<BookingItem>(
        `/bookings/${cancellingTarget.id}/cancel`,
        { method: 'POST' }
      );
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      showToast('Booking cancelled and seats returned.', 'success');
      setCancellingTarget(null);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to cancel booking';
      showToast(msg, 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Your Passes
            </span>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View your confirmed tickets, locked purchase totals, and cancel
              upcoming bookings before doors open.
            </p>
          </div>
          <Link to="/" className="btn-secondary self-start sm:self-auto">
            Browse More Events
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="surface-card h-36 animate-pulse bg-white p-6"
              />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Ticket className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-slate-900">
              No bookings yet
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              When you reserve tickets for an upcoming concert, conference,
              game, or play, your passes will appear right here.
            </p>
            <Link to="/" className="btn-primary mt-6">
              Explore Upcoming Events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const event = booking.event;
              const cancellable = canCancelBooking(booking);
              const categoryMeta = event ? getCategoryMeta(event.category) : null;
              const isConfirmed = booking.status === 'confirmed';

              return (
                <article
                  key={booking.id}
                  className="surface-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`badge ${
                          isConfirmed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isConfirmed ? 'Confirmed' : 'Cancelled'}
                      </span>

                      {categoryMeta && (
                        <span className={`badge ${categoryMeta.badgeClass}`}>
                          <span aria-hidden="true">{categoryMeta.emoji}</span>
                          {categoryMeta.label}
                        </span>
                      )}

                      {event && (
                        <span className="font-mono text-xs text-slate-400">
                          {event.eventCode}
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-xl font-bold text-slate-900">
                      {event ? event.name : 'Event removed'}
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
                      {event && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-amber-500" />
                            {event.venue}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-indigo-500" />
                            {formatEventDateTime(event.date)}
                          </span>
                        </>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-slate-400" />
                        Booked {formatEventDateTime(booking.bookedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-row items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        {booking.tickets}{' '}
                        {booking.tickets === 1 ? 'Ticket' : 'Tickets'}
                      </p>
                      <p className="font-display text-2xl font-extrabold text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>

                    {cancellable && (
                      <button
                        type="button"
                        onClick={() => setCancellingTarget(booking)}
                        className="btn-secondary border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(cancellingTarget)}
        title="Cancel Booking?"
        message={
          cancellingTarget
            ? `Are you sure you want to cancel your ${
                cancellingTarget.tickets
              } ticket(s) for "${
                cancellingTarget.event?.name || 'this event'
              }"? The seats will be returned to availability.`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Tickets"
        isLoading={cancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => setCancellingTarget(null)}
      />
    </div>
  );
}
