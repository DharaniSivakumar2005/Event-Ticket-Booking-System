import React, { useEffect, useState } from 'react';
import { PlusCircle, X } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onUpdated: (updated: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onUpdated }: AddSeatsModalProps) {
  const { showToast } = useToast();
  const [seats, setSeats] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeats('25');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedSeats = Number(seats);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setError('Seats to add must be a whole number >= 1');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await apiRequest<EventItem>(
        `/events/${event.id}/add-seats`,
        {
          method: 'POST',
          body: { seats: parsedSeats },
        }
      );
      showToast(
        `Added ${parsedSeats} seats to "${event.name}" (now ${updated.seatsAvailable})`,
        'success'
      );
      onUpdated(updated);
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to add seats';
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
      aria-labelledby="add-seats-title"
    >
      <div className="modal-panel max-w-md">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="add-seats-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Add Capacity
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {event.name} · Current seats:{' '}
              <span className="font-semibold text-slate-900">
                {event.seatsAvailable}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="add-seats-input" className="input-label">
              Additional Seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              required
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="input-field font-display text-lg font-bold"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
