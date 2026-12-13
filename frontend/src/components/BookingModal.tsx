import React, { useEffect, useState } from 'react';
import { Minus, Plus, Ticket, X } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { BookingItem, EventItem } from '../types';
import {
  calculateBookingTotal,
  formatCurrency,
  formatEventDateTime,
  validateTicketCount,
} from '../utils/eventHelpers';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: (eventId: string, remainingSeats: number, booking: BookingItem) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTickets(1);
    setError(null);
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, submitting, onClose]);

  if (!event) return null;

  const clientValidationError = validateTicketCount(tickets, event.seatsAvailable);
  const totalPrice = calculateBookingTotal(event.price, Math.max(0, tickets));

  const updateTickets = (next: number) => {
    setError(null);
    if (Number.isNaN(next)) {
      setTickets(1);
      return;
    }
    setTickets(Math.max(1, next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateTicketCount(tickets, event.seatsAvailable);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const booking = await apiRequest<BookingItem>(`/events/${event.id}/book`, {
        method: 'POST',
        body: { tickets },
      });
      const updatedSeats =
        booking.event?.seatsAvailable ?? Math.max(0, event.seatsAvailable - tickets);
      showToast(
        `Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${event.name}!`,
        'success'
      );
      onBooked(event.id, updatedSeats, booking);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to complete booking';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="modal-panel">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Reserve Your Seats
            </span>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl font-bold text-slate-900"
            >
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {event.venue} · {formatEventDateTime(event.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Price per ticket</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(event.price)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">Seats available</span>
              <span className="font-semibold text-indigo-700">
                {event.seatsAvailable}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="ticket-count-input" className="input-label">
              Number of Tickets
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => updateTickets(tickets - 1)}
                disabled={tickets <= 1 || submitting}
                aria-label="Decrease tickets"
                className="btn-secondary px-3 py-2.5"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                id="ticket-count-input"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={tickets}
                onChange={(e) => updateTickets(Number(e.target.value))}
                className="input-field text-center font-display text-lg font-bold"
              />

              <button
                type="button"
                onClick={() => updateTickets(tickets + 1)}
                disabled={tickets >= event.seatsAvailable || submitting}
                aria-label="Increase tickets"
                className="btn-secondary px-3 py-2.5"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {(error || clientValidationError) && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error || clientValidationError}
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl bg-navy-900 px-4 py-3.5 text-white">
            <span className="text-sm font-medium text-slate-300">
              Total Due ({tickets} {tickets === 1 ? 'ticket' : 'tickets'})
            </span>
            <span className="font-display text-2xl font-extrabold text-amber-400">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(clientValidationError)}
              className="btn-primary"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
