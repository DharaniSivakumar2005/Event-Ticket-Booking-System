import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { EventCategory, EventItem } from '../types';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSaved: () => void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function EventFormModal({
  isOpen,
  editingEvent,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const { showToast } = useToast();
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('concert');
  const [date, setDate] = useState('');
  const [price, setPrice] = useState('50');
  const [seatsAvailable, setSeatsAvailable] = useState('100');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDate(toDatetimeLocalValue(editingEvent.date));
      setPrice(String(editingEvent.price));
      setSeatsAvailable(String(editingEvent.seatsAvailable));
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      nextWeek.setHours(19, 0, 0, 0);
      setDate(toDatetimeLocalValue(nextWeek.toISOString()));
      setPrice('75');
      setSeatsAvailable('100');
    }
  }, [isOpen, editingEvent]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(price);
    const parsedSeats = Number(seatsAvailable);

    if (!eventCode.trim() || !name.trim() || !venue.trim() || !date) {
      setError('All fields are required');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Price must be 0 or greater');
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError('Seats available must be a whole number >= 0');
      return;
    }

    const payload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      date: new Date(date).toISOString(),
      price: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    setSubmitting(true);
    try {
      if (editingEvent) {
        await apiRequest<EventItem>(`/events/${editingEvent.id}`, {
          method: 'PUT',
          body: payload,
        });
        showToast(`Updated "${payload.name}"`, 'success');
      } else {
        await apiRequest<EventItem>('/events', {
          method: 'POST',
          body: payload,
        });
        showToast(`Created "${payload.name}"`, 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to save event';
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
      aria-labelledby="event-form-modal-title"
    >
      <div className="modal-panel max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2
            id="event-form-modal-title"
            className="font-display text-xl font-bold text-slate-900"
          >
            {editingEvent ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close event dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-code" className="input-label">
                Event Code
              </label>
              <input
                id="event-code"
                type="text"
                required
                placeholder="CON-2026-101"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="input-field font-mono"
              />
            </div>

            <div>
              <label htmlFor="event-category" className="input-label">
                Category
              </label>
              <select
                id="event-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="input-field"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="event-name" className="input-label">
              Event Name
            </label>
            <input
              id="event-name"
              type="text"
              required
              placeholder="Midnight Pulse Electronic Symphony"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="event-venue" className="input-label">
              Venue
            </label>
            <input
              id="event-venue"
              type="text"
              required
              placeholder="Horizon Amphitheatre, Austin"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label htmlFor="event-date" className="input-label">
                Date & Time
              </label>
              <input
                id="event-date"
                type="datetime-local"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="event-price" className="input-label">
                Price (USD)
              </label>
              <input
                id="event-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="event-seats" className="input-label">
                Seats Available
              </label>
              <input
                id="event-seats"
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting
                ? 'Saving...'
                : editingEvent
                ? 'Save Changes'
                : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
