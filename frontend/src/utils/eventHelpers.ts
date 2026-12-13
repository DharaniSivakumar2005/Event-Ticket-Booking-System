import { BookingItem, EventCategory, EventFilters, EventItem } from '../types';

export interface EventBookingState {
  disabled: boolean;
  reason: string | null;
  isLowSeats: boolean;
}

export interface CategoryMeta {
  label: string;
  emoji: string;
  gradient: string;
  badgeClass: string;
}

const CATEGORY_META_MAP: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concert',
    emoji: '🎵',
    gradient: 'from-indigo-600 via-violet-600 to-fuchsia-600',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  conference: {
    label: 'Conference',
    emoji: '🎙️',
    gradient: 'from-slate-800 via-indigo-800 to-cyan-700',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  sports: {
    label: 'Sports',
    emoji: '🏆',
    gradient: 'from-amber-500 via-orange-600 to-rose-600',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  theatre: {
    label: 'Theatre',
    emoji: '🎭',
    gradient: 'from-purple-700 via-rose-700 to-amber-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function getCategoryMeta(category: EventCategory): CategoryMeta {
  return CATEGORY_META_MAP[category];
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function isEventStarted(iso: string, now: Date = new Date()): boolean {
  const eventTime = new Date(iso).getTime();
  return eventTime <= now.getTime();
}

export function getEventBookingState(
  event: Pick<EventItem, 'date' | 'seatsAvailable'>,
  now: Date = new Date()
): EventBookingState {
  if (isEventStarted(event.date, now)) {
    return { disabled: true, reason: 'Event started', isLowSeats: false };
  }
  if (event.seatsAvailable <= 0) {
    return { disabled: true, reason: 'Sold out', isLowSeats: false };
  }
  return {
    disabled: false,
    reason: null,
    isLowSeats: event.seatsAvailable <= 10,
  };
}

export function canCancelBooking(
  booking: { status: BookingItem['status']; event: { date: string } | null },
  now: Date = new Date()
): boolean {
  if (booking.status !== 'confirmed' || !booking.event) {
    return false;
  }
  return !isEventStarted(booking.event.date, now);
}

export function calculateBookingTotal(price: number, tickets: number): number {
  return Math.round(price * tickets * 100) / 100;
}

export function validateTicketCount(
  tickets: number,
  seatsAvailable: number
): string | null {
  if (!Number.isFinite(tickets) || !Number.isInteger(tickets)) {
    return 'Ticket count must be a whole number';
  }
  if (tickets < 1) {
    return 'Select at least 1 ticket';
  }
  if (tickets > seatsAvailable) {
    return `Only ${seatsAvailable} seat(s) available`;
  }
  return null;
}

export function buildSearchParams(filters: EventFilters): string {
  const params = new URLSearchParams();
  (Object.keys(filters) as Array<keyof EventFilters>).forEach((key) => {
    const val = filters[key].trim();
    if (val) {
      params.set(key, val);
    }
  });
  return params.toString();
}

export function hasActiveFilters(filters: EventFilters): boolean {
  return Object.values(filters).some((value) => value.trim().length > 0);
}
