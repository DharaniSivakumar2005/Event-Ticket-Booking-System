import { FilterQuery } from 'mongoose';
import { Event, EventCategory, IEvent } from '../models/Event';
import { AppError } from '../utils/AppError';
import { escapeRegex } from '../utils/regex';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  date: Date;
  price: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

/**
 * Creates a new event after verifying eventCode uniqueness.
 */
export async function createEvent(input: CreateEventInput): Promise<IEvent> {
  const code = input.eventCode.trim();
  const existing = await Event.findOne({ eventCode: code }).lean();
  if (existing) {
    throw new AppError(`Event code "${code}" already exists`, 409);
  }

  return Event.create({
    ...input,
    eventCode: code,
    name: input.name.trim(),
    venue: input.venue.trim(),
  });
}

/**
 * Lists all upcoming events sorted soonest first.
 */
export async function listUpcomingEvents(): Promise<IEvent[]> {
  return Event.find({ date: { $gt: new Date() } }).sort({ date: 1 });
}

/**
 * Searches events using case-insensitive partial matching on name/venue
 * (with escaped regex metacharacters) and optional category, date, and price ranges.
 */
export async function searchEvents(filters: SearchEventFilters): Promise<IEvent[]> {
  const query: FilterQuery<IEvent> = {};

  if (filters.name) {
    query.name = { $regex: escapeRegex(filters.name.trim()), $options: 'i' };
  }

  if (filters.venue) {
    query.venue = { $regex: escapeRegex(filters.venue.trim()), $options: 'i' };
  }

  if (filters.category) {
    query.category = filters.category;
  }

  if (filters.from || filters.to) {
    query.date = {};
    if (filters.from) {
      query.date.$gte = filters.from;
    }
    if (filters.to) {
      query.date.$lte = filters.to;
    }
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    query.price = {};
    if (filters.minPrice !== undefined) {
      query.price.$gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      query.price.$lte = filters.maxPrice;
    }
  }

  return Event.find(query).sort({ date: 1 });
}

/**
 * Fetches a single event by ID or throws 404.
 */
export async function getEventById(id: string): Promise<IEvent> {
  const event = await Event.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return event;
}

/**
 * Updates an event, allowing it to keep its own eventCode while rejecting collisions with others.
 */
export async function updateEvent(
  id: string,
  updates: UpdateEventInput
): Promise<IEvent> {
  const existingEvent = await Event.findById(id);
  if (!existingEvent) {
    throw new AppError('Event not found', 404);
  }

  if (updates.eventCode !== undefined) {
    const trimmedCode = updates.eventCode.trim();
    const collision = await Event.findOne({
      eventCode: trimmedCode,
      _id: { $ne: id },
    }).lean();
    if (collision) {
      throw new AppError(`Event code "${trimmedCode}" already exists`, 409);
    }
    existingEvent.eventCode = trimmedCode;
  }

  if (updates.name !== undefined) existingEvent.name = updates.name.trim();
  if (updates.venue !== undefined) existingEvent.venue = updates.venue.trim();
  if (updates.category !== undefined) existingEvent.category = updates.category;
  if (updates.date !== undefined) existingEvent.date = updates.date;
  if (updates.price !== undefined) existingEvent.price = updates.price;
  if (updates.seatsAvailable !== undefined) {
    existingEvent.seatsAvailable = updates.seatsAvailable;
  }

  await existingEvent.save();
  return existingEvent;
}

/**
 * Deletes an event by ID or throws 404.
 */
export async function deleteEvent(id: string): Promise<void> {
  const deleted = await Event.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Event not found', 404);
  }
}

/**
 * Atomically increments available seats for an event using MongoDB $inc.
 */
export async function addEventSeats(id: string, seats: number): Promise<IEvent> {
  const updated = await Event.findByIdAndUpdate(
    id,
    { $inc: { seatsAvailable: seats } },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('Event not found', 404);
  }

  return updated;
}
