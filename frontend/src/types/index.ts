export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  date: string;
  price: number;
  seatsAvailable: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventFilters {
  name: string;
  venue: string;
  category: '' | EventCategory;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: string;
  user: string;
  event: EventItem | null;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}
