import { Calendar, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryMeta,
  getEventBookingState,
} from '../utils/eventHelpers';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const category = getCategoryMeta(event.category);
  const bookingState = getEventBookingState(event);

  return (
    <article className="event-card flex flex-col">
      {/* Category-colored gradient header band */}
      <div
        className={`relative bg-gradient-to-r ${category.gradient} px-5 py-4 text-white`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">
            <span aria-hidden="true">{category.emoji}</span>
            {category.label}
          </span>
          <span className="rounded-md bg-black/25 px-2 py-0.5 font-mono text-[11px] font-medium text-white/95">
            {event.eventCode}
          </span>
        </div>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-bold leading-snug text-slate-900">
          {event.name}
        </h3>

        <div className="mt-3.5 space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatEventDateTime(event.date)}</span>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <span>{event.venue}</span>
          </div>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between border-t border-slate-100 pt-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Ticket Price
              </p>
              <p className="font-display text-2xl font-extrabold text-slate-900">
                {formatCurrency(event.price)}
              </p>
            </div>

            <div className="text-right">
              {bookingState.disabled ? (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {bookingState.reason}
                </span>
              ) : bookingState.isLowSeats ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 ring-1 ring-rose-200">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" />
                  Only {event.seatsAvailable} seats left
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {event.seatsAvailable} seats left
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={bookingState.disabled}
            onClick={() => onBook(event)}
            aria-label={
              bookingState.disabled
                ? `${event.name} — ${bookingState.reason}`
                : `Book tickets for ${event.name}`
            }
            className="btn-primary mt-4 w-full"
          >
            <Ticket className="h-4 w-4" />
            {bookingState.disabled ? bookingState.reason : 'Book Tickets'}
          </button>
        </div>
      </div>
    </article>
  );
}
