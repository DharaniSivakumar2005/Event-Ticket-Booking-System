# PulsePass — Event Ticket Booking System

**PulsePass** is a full-stack Event Ticket Booking System built from scratch following strict **Test-Driven Development (TDD)**. It features JWT authentication with role-based access control (`user` and `admin`), upcoming event discovery with regex-safe multi-criteria filtering, atomic concurrency-safe seat reservations and cancellations, and a modern responsive React + Tailwind CSS single-page application.

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express, MongoDB + Mongoose, JWT (`jsonwebtoken`), `bcrypt`, Zod validation, Helmet, CORS
- **Frontend:** React 18 (Vite + TypeScript), React Router v6, Tailwind CSS v3, Lucide React icons, custom `Inter` + `Sora` typography
- **Testing:** Jest + Supertest + `mongodb-memory-server` (backend API & concurrency integration tests), Vitest + `@vitest/coverage-v8` (frontend helper unit tests)

---

## Project Structure

```text
Event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment and MongoDB connection helpers
│   │   ├── middleware/      # JWT auth, role guard, Zod validator, central error handler
│   │   ├── models/          # Mongoose schemas (User, Event, Booking)
│   │   ├── routes/          # Express routers (auth, events, bookings)
│   │   ├── services/        # Business logic & atomic MongoDB operations
│   │   ├── utils/           # AppError, asyncHandler, escapeRegex
│   │   ├── app.ts           # Express application (imported by tests & server)
│   │   ├── server.ts        # HTTP entrypoint
│   │   └── seed.ts          # Idempotent sample admin, user, and events seeder
│   ├── tests/               # Jest + Supertest suites (auth, events, bookings)
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/             # Fetch API client attaching stored JWT
│   │   ├── components/      # Navbar, EventCard, BookingModal, Admin modals, RouteGuards
│   │   ├── context/         # AuthContext (localStorage) & ToastContext
│   │   ├── pages/           # AuthPage, EventsPage, MyBookingsPage, AdminPage
│   │   ├── types/           # TypeScript domain interfaces
│   │   └── utils/           # Tested pure helper utilities (Vitest)
│   └── .env.example
├── docs/screenshots/        # Live application UI screenshots
├── prompts/                 # Unedited AI session transcript (redacted for PII/paths)
└── README.md
```

---

## Setup & Run Instructions

### Prerequisites
- **Node.js** >= 20 (verified on v24.15.0)
- **MongoDB** running locally (`mongodb://localhost:27017`) or via MongoDB Atlas

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` as needed:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/pulsepass_events
JWT_SECRET=replace-with-a-long-random-secret-key
JWT_EXPIRES_IN=7d
ADMIN_SIGNUP_CODE=PULSEPASS-ADMIN-2026
CLIENT_ORIGIN=http://localhost:5173
```

Seed sample data (admin account, standard user account, and 6 sample events):
```bash
npm run seed
```
Seeded demo credentials:
- **Admin:** `admin@pulsepass.io` / `AdminPass123!`
- **User:** `alex@pulsepass.io` / `UserPass123!`

Start the backend API server:
```bash
npm run dev
# Or production build:
npm run build && npm start
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` to `http://localhost:5000` by default (or configure `VITE_API_URL` in `frontend/.env`).

---

## REST API Reference

| Method | Endpoint | Auth / Role | Description | Key Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API health check | `200` |
| `POST` | `/api/auth/register` | Public | Register user (or admin with valid `adminCode`) | `201`, `400`, `403`, `409` |
| `POST` | `/api/auth/login` | Public | Login with email/password (uniform 401 error) | `200`, `400`, `401` |
| `GET` | `/api/events` | JWT | List upcoming events sorted soonest first | `200`, `401` |
| `GET` | `/api/events/search` | JWT | Filter by `name`, `venue`, `category`, `from`/`to`, `minPrice`/`maxPrice` | `200`, `400`, `401` |
| `GET` | `/api/events/:id` | JWT | Fetch single event details | `200`, `400`, `401`, `404` |
| `POST` | `/api/events` | JWT + `admin` | Create new event (unique `eventCode`) | `201`, `400`, `401`, `403`, `409` |
| `PUT` | `/api/events/:id` | JWT + `admin` | Update event (keeps own code, blocks collisions) | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/events/:id` | JWT + `admin` | Delete event | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/events/:id/add-seats` | JWT + `admin` | Atomically `$inc` `seatsAvailable` (whole number >= 1) | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/events/:id/book` | JWT | Atomically reserve seats and create confirmed booking | `201`, `400`, `401`, `404` |
| `GET` | `/api/bookings/me` | JWT | List logged-in user's bookings with populated events | `200`, `401` |
| `POST` | `/api/bookings/:id/cancel` | JWT (owner) | Atomically cancel before event starts & return seats | `200`, `400`, `401`, `403`, `404`, `409` |

---

## Architecture & Design Notes

### Backend Architecture
- **Layered Separation:** `routes` (HTTP + Zod schema validation) → `services` (pure business rules & atomic persistence) → `models` (Mongoose schemas + indexes). `src/app.ts` is decoupled from `src/server.ts` so Supertest can test the Express app directly without binding ports.
- **Concurrency Safety (No Oversell / No Double Refund):**
  - **Booking:** Seat reservation executes as a **single conditional atomic update**: `Event.findOneAndUpdate({ _id: eventId, seatsAvailable: { $gte: tickets }, date: { $gt: now } }, { $inc: { seatsAvailable: -tickets } })`. Only if that atomic decrement succeeds does the service compute `totalPrice = event.price * tickets` (locking the price at booking time) and persist the `Booking`. If `Booking.create` fails unexpectedly, reserved seats are immediately released via `$inc: { seatsAvailable: tickets }`.
  - **Cancellation:** Ownership, existence, and event start time are verified, and then `Booking.findOneAndUpdate({ _id: bookingId, user: userId, status: 'confirmed' }, { $set: { status: 'cancelled' } })` flips `confirmed → cancelled` atomically. Seats are incremented back via `$inc` **only** when that atomic transition succeeds, preventing concurrent double-cancellations from returning seats twice.
- **Regex Safety & Route Ordering:** `/api/events/search` is registered **before** `/api/events/:id` so `"search"` is never parsed as an ObjectId. Partial text searches escape all RegExp metacharacters (`escapeRegex`) before building `$regex` queries.

### UI / Design Notes
- **Visual Identity:** Custom **PulsePass** ticket-pulse SVG wordmark, deep navy (`#070B14` / `#0B1120`) surfaces paired with vibrant indigo/violet (`#4F46E5`) actions and warm amber (`#F59E0B`) highlights, pairing `Sora` display headings with `Inter` body text.
- **Reusable Component System:** Buttons (`.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-ghost`), form controls (`.input-field`, `.input-label`), cards (`.surface-card`, `.event-card`), badges, and modal containers are consolidated under `@layer components` in `frontend/src/index.css`.
- **Responsive UX:** Split-screen authentication hero, sticky dark navbar with mobile drawer, 300ms debounced search bar, skeleton loaders, low-seat urgency indicators, and accessible modal dialogs (`role="dialog"`, `aria-modal`, Escape dismissal).

---

## Screenshots

### Split-Screen Login & Registration
![Split-Screen Login](docs/screenshots/01-login-split-screen.png)

### Upcoming Events Dashboard & Multi-Filter Search
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)

### Interactive Ticket Booking Modal
![Booking Modal](docs/screenshots/03-booking-modal.png)

### My Bookings & Live Toast Notification
![My Bookings Page](docs/screenshots/04-my-bookings.png)

### Admin Event Inventory Console
![Admin Console](docs/screenshots/05-admin-console.png)

---

## Test Report & Coverage

### Backend Integration Tests (`cd backend && npm run test:coverage`)
All **3 test suites (37 tests)** pass against `mongodb-memory-server`:

```text
PASS tests/events.test.ts (6.705 s)
  Events API (/api/events)
    Authentication & Authorization
      √ rejects unauthenticated requests to GET /api/events with 401 (229 ms)
      √ forbids non-admin users from creating, updating, deleting, or adding seats (403) (148 ms)
    POST /api/events
      √ allows admin to create an event and returns 201 (130 ms)
      √ rejects creating an event with duplicate eventCode (409) (181 ms)
      √ rejects invalid category, negative price, or non-integer seats (400) (159 ms)
    GET /api/events
      √ lists only upcoming events ordered soonest first (156 ms)
    GET /api/events/search
      √ matches /search route before /:id and supports case-insensitive partial search with escaped regex characters (148 ms)
      √ filters by venue, category, date range, and price range (151 ms)
      √ returns empty array when no events match filters (168 ms)
    GET /api/events/:id, PUT /api/events/:id, DELETE /api/events/:id
      √ fetches single event, updates keeping its own code, rejects colliding code, and deletes (232 ms)
      √ returns 404 when updating or deleting a non-existent event (135 ms)
    POST /api/events/:id/add-seats
      √ atomically increments seatsAvailable for whole number >= 1 (243 ms)
      √ rejects non-integer, zero, or negative seat additions (400) (172 ms)
      √ returns 404 when adding seats to a missing event (148 ms)

PASS tests/bookings.test.ts (7.66 s)
  Bookings API & Business Rules
    Authentication
      √ rejects unauthenticated booking requests (401) (246 ms)
    POST /api/events/:id/book
      √ books tickets, decrements seatsAvailable, and locks totalPrice at booking time (291 ms)
      √ rejects invalid ticket counts (0, negative, float) without modifying seats (400) (290 ms)
      √ rejects booking when requested tickets exceed seatsAvailable without modifying seats (400) (208 ms)
      √ rejects booking a past event (400) (210 ms)
      √ returns 404 when booking a non-existent event (206 ms)
      √ releases reserved seats if booking creation fails unexpectedly (196 ms)
    GET /api/bookings/me
      √ returns only the logged-in user bookings with event details populated (228 ms)
    POST /api/bookings/:id/cancel
      √ allows booking owner to cancel before event starts and returns seats (300 ms)
      √ forbids another user from cancelling someone else booking (403) (229 ms)
      √ rejects cancelling an already cancelled booking (409) (216 ms)
      √ rejects cancellation once the event has started (400) (196 ms)
      √ returns 404 when cancelling a non-existent booking (244 ms)
    Concurrency Safety
      √ never oversells seats under concurrent booking requests (247 ms)
      √ returns seats only once under concurrent cancellation requests (270 ms)

PASS tests/auth.test.ts
  Auth API (/api/auth)
    POST /api/auth/register
      √ registers a standard user with hashed password and returns JWT (130 ms)
      √ registers an admin user only when valid ADMIN_SIGNUP_CODE is supplied (72 ms)
      √ rejects registration with an invalid adminCode (403) (4 ms)
      √ rejects duplicate email registration (409) (62 ms)
      √ validates required fields and password strength (400) (4 ms)
    POST /api/auth/login
      √ logs in an existing user with valid credentials and returns JWT (124 ms)
      √ returns the exact same 401 error message for wrong email and wrong password (183 ms)
      √ validates login input (400) (60 ms)

---------------------|---------|----------|---------|---------|-------------------
File                 | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
---------------------|---------|----------|---------|---------|-------------------
All files            |   92.79 |    70.75 |   93.61 |   93.56 |                   
 src                 |    90.9 |      100 |       0 |    90.9 |                   
  app.ts             |    90.9 |      100 |       0 |    90.9 | 23,31             
 src/config          |     100 |    71.42 |     100 |     100 |                   
  env.ts             |     100 |    71.42 |     100 |     100 | 11-13,15          
 src/middleware      |   78.12 |    53.12 |     100 |   78.12 |                   
  auth.ts            |   80.76 |     62.5 |     100 |   80.76 | 24-25,38,48-49    
  errorHandler.ts    |   66.66 |    42.85 |     100 |   66.66 | 37-38,42-44,54-57 
  validate.ts        |     100 |      100 |     100 |     100 |                   
 src/models          |   80.76 |      100 |   66.66 |   80.76 |                   
  Booking.ts         |     100 |      100 |     100 |     100 |                   
  Event.ts           |     100 |      100 |     100 |     100 |                   
  User.ts            |    37.5 |      100 |       0 |    37.5 | 44-48             
 src/routes          |     100 |       50 |     100 |     100 |                   
  auth.routes.ts     |     100 |      100 |     100 |     100 |                   
  booking.routes.ts  |     100 |      100 |     100 |     100 |                   
  event.routes.ts    |     100 |       50 |     100 |     100 | 47-61             
 src/services        |   97.22 |    87.75 |     100 |   99.28 |                   
  auth.service.ts    |     100 |    81.81 |     100 |     100 | 35-36             
  booking.service.ts |     100 |      100 |     100 |     100 |                   
  event.service.ts   |   94.28 |    84.61 |     100 |   98.46 | 136               
 src/utils           |     100 |        0 |     100 |     100 |                   
  AppError.ts        |     100 |        0 |     100 |     100 | 8                 
  asyncHandler.ts    |     100 |      100 |     100 |     100 |                   
  regex.ts           |     100 |      100 |     100 |     100 |                   
---------------------|---------|----------|---------|---------|-------------------
Test Suites: 3 passed, 3 total
Tests:       37 passed, 37 total
```

### Frontend Helper Unit Tests (`cd frontend && npm run test:coverage`)
All **15 tests** in `src/utils/eventHelpers.test.ts` pass with **100% coverage**:

```text
 ✓ src/utils/eventHelpers.test.ts (15 tests) 47ms

 Test Files  1 passed (1)
      Tests  15 passed (15)

 % Coverage report from v8
-----------------|---------|----------|---------|---------|-------------------
File             | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-----------------|---------|----------|---------|---------|-------------------
All files        |     100 |      100 |     100 |     100 |                   
 eventHelpers.ts |     100 |      100 |     100 |     100 |                   
-----------------|---------|----------|---------|---------|-------------------
```

---

## My AI Usage

### (a) AI Tools Used
- **Antigravity (powered by Gemini)**: Used as the primary agentic full-stack engineering assistant inside the local workspace for architecture design, test-first authoring, backend/frontend implementation, build verification, headless browser screenshot automation, and documentation.

### (b) How AI Was Used
1. **Project Scaffolding & Hermetic Tooling Setup:** Configured TypeScript, Jest (`ts-jest`), Vite, Tailwind CSS, and `mongodb-memory-server` with workspace-local binary caching and `typeRoots` isolation so compilation and test execution stayed self-contained.
2. **Strict Red → Green TDD Workflow:** For every feature vertical (Auth, Events, Bookings, and Frontend Helpers), AI first authored failing Supertest/Vitest specifications (`test: ... (red)` commits), ran them to verify genuine failures, and then implemented the minimal clean layers (`feat: ... (green)` commits) until every assertion passed.
3. **Concurrency & Business Rule Engineering:** AI helped structure the single conditional atomic seat reservation (`findOneAndUpdate` with `seatsAvailable >= tickets` and `date > now`), automatic seat-release rollback on booking persistence failure, and atomic `confirmed → cancelled` status transitions so parallel requests cannot oversell or double-refund seats.
4. **UI/UX Design & Live Verification:** AI crafted the PulsePass visual system (deep navy/indigo/amber palette, split-screen login hero, gradient event cards, reusable Tailwind `@layer components`, and accessible modals), and automated a live MongoDB + Express + Vite + headless Chrome CDP run to seed real data, exercise booking/admin flows, and capture the screenshots above.

### (c) Personal Reflection on Impact
Using an AI agent with a **strict TDD discipline** made a major difference in reliability and speed. Rather than trusting generated code upfront, writing the Red test suite first — especially for tricky edge cases like regex metacharacter escaping (`c++ & rust (live)`), locked `totalPrice` after admin price edits, and `Promise.all` concurrent booking/cancellation races — forced every AI-authored service method to prove its correctness against a real MongoDB engine. When environment issues appeared (such as `@types/express@5` parameter typing, `mongodb-memory-server` walking parent folders, or CORS mismatch during headless screenshot capture), iterating directly from real compiler and runtime diagnostics kept every fix grounded and transparent. Overall, AI compressed boilerplate and UI polish time dramatically while TDD and automated verification ensured engineering rigor stayed firmly in control.
