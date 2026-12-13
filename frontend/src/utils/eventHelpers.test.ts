import { describe, expect, it } from 'vitest';
import {
  buildSearchParams,
  calculateBookingTotal,
  canCancelBooking,
  formatCurrency,
  formatEventDateTime,
  getCategoryMeta,
  getEventBookingState,
  hasActiveFilters,
  isEventStarted,
  validateTicketCount,
} from './eventHelpers';

describe('Frontend Event & Booking Helpers', () => {
  const fixedNow = new Date('2026-12-13T12:00:00.000Z');
  const futureDate = '2026-12-20T18:00:00.000Z';
  const pastDate = '2026-12-10T18:00:00.000Z';

  describe('isEventStarted', () => {
    it('returns true when event date is in the past or equal to now', () => {
      expect(isEventStarted(pastDate, fixedNow)).toBe(true);
      expect(isEventStarted(fixedNow.toISOString(), fixedNow)).toBe(true);
    });

    it('returns false when event date is in the future', () => {
      expect(isEventStarted(futureDate, fixedNow)).toBe(false);
    });
  });

  describe('getEventBookingState', () => {
    it('disables booking with "Event started" if event already began', () => {
      expect(
        getEventBookingState({ date: pastDate, seatsAvailable: 50 }, fixedNow)
      ).toEqual({
        disabled: true,
        reason: 'Event started',
        isLowSeats: false,
      });
    });

    it('disables booking with "Sold out" when seatsAvailable is 0', () => {
      expect(
        getEventBookingState({ date: futureDate, seatsAvailable: 0 }, fixedNow)
      ).toEqual({
        disabled: true,
        reason: 'Sold out',
        isLowSeats: false,
      });
    });

    it('flags low seats when 10 or fewer seats remain', () => {
      expect(
        getEventBookingState({ date: futureDate, seatsAvailable: 6 }, fixedNow)
      ).toEqual({
        disabled: false,
        reason: null,
        isLowSeats: true,
      });
    });

    it('enables booking normally when plenty of seats are available', () => {
      expect(
        getEventBookingState({ date: futureDate, seatsAvailable: 40 }, fixedNow)
      ).toEqual({
        disabled: false,
        reason: null,
        isLowSeats: false,
      });
    });
  });

  describe('canCancelBooking', () => {
    it('returns true for confirmed future booking', () => {
      expect(
        canCancelBooking(
          { status: 'confirmed', event: { date: futureDate } },
          fixedNow
        )
      ).toBe(true);
    });

    it('returns false for already cancelled booking or started event', () => {
      expect(
        canCancelBooking(
          { status: 'cancelled', event: { date: futureDate } },
          fixedNow
        )
      ).toBe(false);

      expect(
        canCancelBooking(
          { status: 'confirmed', event: { date: pastDate } },
          fixedNow
        )
      ).toBe(false);

      expect(
        canCancelBooking({ status: 'confirmed', event: null }, fixedNow)
      ).toBe(false);
    });
  });

  describe('calculateBookingTotal & validateTicketCount', () => {
    it('computes accurate total price without floating-point drift', () => {
      expect(calculateBookingTotal(19.99, 3)).toBe(59.97);
      expect(calculateBookingTotal(89, 2)).toBe(178);
    });

    it('validates whole ticket counts against available seats', () => {
      expect(validateTicketCount(0, 10)).toBe('Select at least 1 ticket');
      expect(validateTicketCount(1.5, 10)).toBe('Ticket count must be a whole number');
      expect(validateTicketCount(11, 10)).toBe('Only 10 seat(s) available');
      expect(validateTicketCount(4, 10)).toBeNull();
    });
  });

  describe('buildSearchParams & hasActiveFilters', () => {
    it('omits blank filter values and builds clean query string', () => {
      const qs = buildSearchParams({
        name: 'Jazz',
        venue: '  ',
        category: 'concert',
        from: '',
        to: '',
        minPrice: '25',
        maxPrice: '',
      });
      expect(qs).toBe('name=Jazz&category=concert&minPrice=25');
    });

    it('detects whether any filter is active', () => {
      expect(
        hasActiveFilters({
          name: '',
          venue: '',
          category: '',
          from: '',
          to: '',
          minPrice: '',
          maxPrice: '',
        })
      ).toBe(false);

      expect(
        hasActiveFilters({
          name: '',
          venue: 'Arena',
          category: '',
          from: '',
          to: '',
          minPrice: '',
          maxPrice: '',
        })
      ).toBe(true);
    });
  });

  describe('formatCurrency, formatEventDateTime & getCategoryMeta', () => {
    it('formats USD currency cleanly', () => {
      expect(formatCurrency(0)).toBe('$0.00');
      expect(formatCurrency(149.5)).toBe('$149.50');
    });

    it('formats valid ISO dates and handles invalid dates safely', () => {
      expect(formatEventDateTime('2026-12-20T18:00:00.000Z')).toContain('2026');
      expect(formatEventDateTime('not-a-date')).toBe('Invalid date');
    });

    it('returns visual metadata for each event category', () => {
      expect(getCategoryMeta('concert').label).toBe('Concert');
      expect(getCategoryMeta('conference').label).toBe('Conference');
      expect(getCategoryMeta('sports').label).toBe('Sports');
      expect(getCategoryMeta('theatre').label).toBe('Theatre');
    });
  });
});
