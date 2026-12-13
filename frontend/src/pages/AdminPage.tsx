import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, PlusCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { EventFormModal } from '../components/EventFormModal';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryMeta,
} from '../utils/eventHelpers';

export function AdminPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      // /events/search with no query returns all events sorted soonest first
      const data = await apiRequest<EventItem[]>('/events/search');
      setEvents(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to load events';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleDelete = async () => {
    if (!deletingEvent) return;
    setDeleting(true);
    try {
      await apiRequest(`/events/${deletingEvent.id}`, { method: 'DELETE' });
      setEvents((prev) => prev.filter((e) => e.id !== deletingEvent.id));
      showToast(`Deleted "${deletingEvent.name}"`, 'success');
      setDeletingEvent(null);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Failed to delete event';
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const totalOpenSeats = events.reduce((sum, ev) => sum + ev.seatsAvailable, 0);
  const soldOutCount = events.filter((ev) => ev.seatsAvailable === 0).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600">
              <ShieldCheck className="h-4 w-4" />
              Organizer Administration
            </span>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
              Event Inventory Console
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create, update, remove events, and allocate additional seat capacity atomically.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
            className="btn-primary self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Event
          </button>
        </div>

        {/* Summary Stats */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="surface-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Managed Events
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-slate-900">
              {events.length}
            </p>
          </div>
          <div className="surface-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Seats Available
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-indigo-600">
              {totalOpenSeats}
            </p>
          </div>
          <div className="surface-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Sold Out Events
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-rose-600">
              {soldOutCount}
            </p>
          </div>
        </div>

        {/* Events Table */}
        <div className="surface-card overflow-hidden">
          {loading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-slate-900">
                No events created yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add your first live event to start selling tickets.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Code</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-5 py-3.5">Price</th>
                    <th className="px-5 py-3.5">Seats</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {events.map((ev) => {
                    const cat = getCategoryMeta(ev.category);
                    return (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-semibold text-slate-600">
                          {ev.eventCode}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{ev.name}</p>
                          <p className="text-xs text-slate-500">{ev.venue}</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className={`badge ${cat.badgeClass}`}>
                            <span aria-hidden="true">{cat.emoji}</span>
                            {cat.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {formatEventDateTime(ev.date)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                          {formatCurrency(ev.price)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`font-bold ${
                              ev.seatsAvailable === 0
                                ? 'text-rose-600'
                                : ev.seatsAvailable <= 10
                                ? 'text-amber-600'
                                : 'text-emerald-700'
                            }`}
                          >
                            {ev.seatsAvailable}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSeatsEvent(ev)}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                              title="Add seats"
                            >
                              <PlusCircle className="h-3.5 w-3.5 text-indigo-600" />
                              + Seats
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEvent(ev);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${ev.name}`}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingEvent(ev)}
                              aria-label={`Delete ${ev.name}`}
                              className="btn-secondary border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <EventFormModal
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => setFormOpen(false)}
        onSaved={() => void loadEvents()}
      />

      <AddSeatsModal
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onUpdated={(updated) =>
          setEvents((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          )
        }
      />

      <ConfirmModal
        isOpen={Boolean(deletingEvent)}
        title="Delete Event?"
        message={
          deletingEvent
            ? `Permanently delete "${deletingEvent.name}" (${deletingEvent.eventCode})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Event"
        cancelLabel="Cancel"
        isLoading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeletingEvent(null)}
      />
    </div>
  );
}
