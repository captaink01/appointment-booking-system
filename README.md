# Bookly  Appointment Booking System

A full-stack appointment booking system for small businesses (barbers, consultants, clinics). Clients book from real availability. Owners manage their services, working hours, and bookings from a dashboard.

**Live demo:**https://appointment-booking-system-gamma-three.vercel.app/
**API:** https://appointment-booking-system-9jpa.onrender.com/

> **Note:** The backend runs on a free hosting tier, so the first load can take up to a minute while the server wakes up. After that it's fast.

Demo accounts:
- Owner: `owner@example.com` / `password123`
- Client: register your own, or use `client@example.com` / `password123`

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS v4 |
| Routing | React Router v6 |
| Backend | Express + TypeScript |
| Database | PostgreSQL 16 |
| ORM | Prisma 7 (with `@prisma/adapter-pg` driver adapter) |
| Auth | JWT (stateless) + bcrypt password hashing |
| Deployment | Vercel (frontend) + Render (backend) + Neon (PostgreSQL) |

## Architecture

```
┌──────────────┐       HTTPS        ┌──────────────────┐       ┌────────────┐
│  React SPA   │ ─────────────────▶ │   Express API    │ ────▶ │ PostgreSQL │
│   (Vercel)   │ ◀───────────────── │    (Render)      │ ◀──── │   (Neon)   │
└──────────────┘     JSON + JWT     └──────────────────┘       └────────────┘
```

The frontend and backend are separate deployments. The frontend is a static bundle. The backend is a Node process connected to a managed PostgreSQL database. Authentication is stateless: the JWT carries identity, and the server does not maintain sessions.

## What it does

**Clients** register an account, browse services, pick a date, see only the slots that are actually free, and book. They can see and cancel their own appointments.

**Owners** see every booking, confirm or complete them, cancel with a modal confirmation, manage services (create/edit/delete), and edit their weekly working hours. Changes to availability immediately affect what clients can book.

## Booking logic

The availability endpoint generates candidate time slots by:

1. Reading the owner's `Availability` rows for the weekday of the target date.
2. Walking each window in steps of the service's duration.
3. Filtering out any slot that overlaps an existing `PENDING` or `CONFIRMED` appointment.

The booking endpoint prevents double-booking with a **Serializable transaction**. Two clients requesting the same slot at the same millisecond cannot both succeed — PostgreSQL aborts the losing transaction at commit time, and the API returns `409 Conflict`.

## Design decisions

**Single-tenant.** One business per deployment. The owner account is provisioned via `prisma/seed.ts` (development) or a gated `POST /api/seed` endpoint (production). Public self-registration is reserved for clients. A public "register as owner" form would be a privilege-escalation bug, not a feature.

**Timezone simplification.** All times are treated as UTC end to end. Availability `HH:MM` strings are UTC. Dates are UTC-anchored. This is a portfolio-scope simplification; a production deployment would add a `Business.timezone` column and convert on both sides.

**Stateless auth.** JWT is signed but not encrypted. Role changes only propagate on the next login. A production app would use short-lived access tokens + refresh tokens stored in the DB.

## Known limitations (future work)

- No email notifications — confirmations exist only in-app.
- No timezone-aware dates — see Design Decisions.
- No cancellation window (e.g. "no cancels within 24 hours").
- No buffer between appointments (haircut cleanup, clinic room sanitization).
- Services with appointment history cannot be deleted — the FK forbids it. A production app would add an `archived` boolean.
- Overnight availability (e.g. 22:00–02:00) is unsupported.
- Owner dashboard sidebar is hidden on mobile.
- No live sync — a slot booked by another user is not removed from your view until you refresh.

## Local development

Requires Node 20+, PostgreSQL 16, and a WSL or Linux shell.

```bash
# Terminal 1 — backend
cd server
npm install
cp .env.example .env     # fill in DATABASE_URL, JWT_SECRET, SEED_TOKEN
npx prisma7 migrate dev
npx tsx prisma/seed.ts
npm run dev              # http://localhost:4000

# Terminal 2 — frontend
cd client
npm install
npm run dev              # http://localhost:5173
```