import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { User } from './models/User';
import { Event, EventCategory } from './models/Event';

interface SeedEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  daysFromNow: number;
  hour: number;
  price: number;
  seatsAvailable: number;
}

const SAMPLE_EVENTS: SeedEvent[] = [
  {
    eventCode: 'CON-2026-101',
    name: 'Midnight Pulse Electronic Symphony',
    venue: 'Horizon Amphitheatre, Austin',
    category: 'concert',
    daysFromNow: 3,
    hour: 20,
    price: 89,
    seatsAvailable: 140,
  },
  {
    eventCode: 'CNF-2026-204',
    name: 'Cloud & AI Systems Summit 2026',
    venue: 'Moscone West Pavilion, San Francisco',
    category: 'conference',
    daysFromNow: 6,
    hour: 9,
    price: 249,
    seatsAvailable: 85,
  },
  {
    eventCode: 'SPT-2026-309',
    name: 'Grand Slam Twilight Finals',
    venue: 'Arthur Ashe Arena, New York',
    category: 'sports',
    daysFromNow: 9,
    hour: 18,
    price: 175,
    seatsAvailable: 6,
  },
  {
    eventCode: 'THT-2026-412',
    name: 'The Glass Orchestra: Revival',
    venue: 'Royal Lyric Playhouse, Chicago',
    category: 'theatre',
    daysFromNow: 14,
    hour: 19,
    price: 110,
    seatsAvailable: 42,
  },
  {
    eventCode: 'CON-2026-118',
    name: 'Velvet Horizon Acoustic Tour',
    venue: 'Red Rocks Terrace, Denver',
    category: 'concert',
    daysFromNow: 21,
    hour: 20,
    price: 95,
    seatsAvailable: 0,
  },
  {
    eventCode: 'CNF-2026-225',
    name: 'Design Craft & Product Futures',
    venue: 'Harborfront Hall, Seattle',
    category: 'conference',
    daysFromNow: 28,
    hour: 10,
    price: 165,
    seatsAvailable: 210,
  },
];

function futureDateAtHour(daysFromNow: number, hour: number): Date {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function seed(): Promise<void> {
  await connectDB(env.mongoUri);
  console.log('Seeding PulsePass database...');

  const adminPassword = await bcrypt.hash('AdminPass123!', 10);
  await User.findOneAndUpdate(
    { email: 'admin@pulsepass.io' },
    {
      $setOnInsert: {
        name: 'PulsePass Admin',
        email: 'admin@pulsepass.io',
        password: adminPassword,
        role: 'admin',
      },
    },
    { upsert: true, new: true }
  );

  const userPassword = await bcrypt.hash('UserPass123!', 10);
  await User.findOneAndUpdate(
    { email: 'alex@pulsepass.io' },
    {
      $setOnInsert: {
        name: 'Alex Rivera',
        email: 'alex@pulsepass.io',
        password: userPassword,
        role: 'user',
      },
    },
    { upsert: true, new: true }
  );

  for (const item of SAMPLE_EVENTS) {
    await Event.findOneAndUpdate(
      { eventCode: item.eventCode },
      {
        $setOnInsert: {
          eventCode: item.eventCode,
          name: item.name,
          venue: item.venue,
          category: item.category,
          date: futureDateAtHour(item.daysFromNow, item.hour),
          price: item.price,
          seatsAvailable: item.seatsAvailable,
        },
      },
      { upsert: true, new: true }
    );
  }

  console.log('Seed complete.');
  console.log('Admin login: admin@pulsepass.io / AdminPass123!');
  console.log('User login:  alex@pulsepass.io / UserPass123!');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
