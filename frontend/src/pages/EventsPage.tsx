import { useCallback, useEffect, useState } from 'react';
import { CalendarSearch, RotateCcw, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventCardSkeleton } from '../components/EventCardSkeleton';
import { useToast } from '../context/ToastContext';
import { EventCategory, EventFilters, EventItem } from '../types';
import { buildSearchParams, hasActiveFilters } from '../utils/eventHelpers';

const INITIAL_FILTERS: EventFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

export function EventsPage() {
  const { showToast } = useToast();
  const [filters, setFilters] = useState<EventFilters>(INITIAL_FILTERS);
  const [debouncedFilters, setDebouncedFilters] =
    useState<EventFilters>(INITIAL_FILTERS);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  // Debounce filter changes by 300ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFilters(filters);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters]);

  const fetchEvents = useCallback(
    async (activeFilters: EventFilters) => {
      setLoading(true);
      try {
        const filtering = hasActiveFilters(activeFilters);
        const queryString = filtering ? buildSearchParams(activeFilters) : '';
        const endpoint = filtering ? `/events/search?${queryString}` : '/events';
        const data = await apiRequest<EventItem[]>(endpoint);
        setEvents(data);
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Unable to load events';
        showToast(msg, 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void fetchEvents(debouncedFilters);
  }, [debouncedFilters, fetchEvents]);

  const handleFilterChange = (
    field: keyof EventFilters,
    value: string
  ) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setDebouncedFilters(INITIAL_FILTERS);
  };

  const handleBooked = (eventId: string, remainingSeats: number) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, seatsAvailable: remainingSeats } : ev
      )
    );
  };

  const filtering = hasActiveFilters(filters);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-950 py-10 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/4 h-48 w-64 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-white/15">
                <Sparkles className="h-3.5 w-3.5" />
                Live Schedule
              </span>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Discover Upcoming Events
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
                Browse concerts, conferences, championship sports, and live
                theatre. Filter by venue, category, date, or price to find your next experience.
              </p>
            </div>

            <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm md:self-auto">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Showing Events
                </p>
                <p className="font-display text-2xl font-extrabold text-amber-400">
                  {loading ? '—' : events.length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Search & Filter Panel */}
        <section
          aria-label="Search and Filter Events"
          className="surface-card mb-8 p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              Search & Filters
            </div>
            <button
              type="button"
              onClick={clearFilters}
              disabled={!filtering}
              className="btn-ghost px-3 py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="filter-name" className="input-label">
                Event Name
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="filter-name"
                  type="text"
                  placeholder="Search by title..."
                  value={filters.name}
                  onChange={(e) => handleFilterChange('name', e.target.value)}
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-venue" className="input-label">
                Venue
              </label>
              <input
                id="filter-venue"
                type="text"
                placeholder="City or arena..."
                value={filters.venue}
                onChange={(e) => handleFilterChange('venue', e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="filter-category" className="input-label">
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) =>
                  handleFilterChange('category', e.target.value as '' | EventCategory)
                }
                className="input-field"
              >
                <option value="">All categories</option>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="filter-min-price" className="input-label">
                  Min Price ($)
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min={0}
                  placeholder="0"
                  value={filters.minPrice}
                  onChange={(e) =>
                    handleFilterChange('minPrice', e.target.value)
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="filter-max-price" className="input-label">
                  Max Price ($)
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  placeholder="500"
                  value={filters.maxPrice}
                  onChange={(e) =>
                    handleFilterChange('maxPrice', e.target.value)
                  }
                  className="input-field"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="filter-from" className="input-label">
                From Date
              </label>
              <input
                id="filter-from"
                type="date"
                value={filters.from}
                onChange={(e) => handleFilterChange('from', e.target.value)}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="filter-to" className="input-label">
                To Date
              </label>
              <input
                id="filter-to"
                type="date"
                value={filters.to}
                onChange={(e) => handleFilterChange('to', e.target.value)}
                className="input-field"
              />
            </div>
          </div>
        </section>

        {/* Events Grid / Skeletons / Empty State */}
        {loading ? (
          <div
            aria-label="Loading events"
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <CalendarSearch className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-slate-900">
              No matching events found
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              {filtering
                ? 'Try adjusting or clearing your search filters to explore all upcoming live events.'
                : 'There are currently no upcoming events scheduled. Check back soon!'}
            </p>
            {filtering && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-primary mt-6"
              >
                <RotateCcw className="h-4 w-4" />
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBook={(ev) => setSelectedEvent(ev)}
              />
            ))}
          </div>
        )}
      </main>

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
