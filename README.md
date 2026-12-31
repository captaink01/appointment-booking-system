# Bookly · Studio appointments

[Explore the live demo](https://appointment-booking-system-gamma-three.vercel.app/) · [Engineering walkthrough](docs/engineering.md) · [Deployment](docs/deployment.md) · [Automated checks](https://github.com/captaink01/appointment-booking-system/actions/workflows/checks.yml)

A full-stack appointment planner for a single barber studio. Customers request, reschedule and cancel visits. The owner approves requests, sets breaks and days off, manages services and reviews customer history.

![Bookly sample studio](docs/desktop-light.png)

[Dark mode](docs/desktop-dark.png) · [Mobile booking](docs/phone-pick.png) · [Owner calendar](docs/desktop-owner.png)

## Try both roles

1. Choose **Book a visit**, select a service and pick a future date and time. Submit a request.
2. Choose **Owner view → Appointments**. Filter by **Pending** and confirm the request.
3. Switch to **Customer view → My appointments**. Check the updated status or move the visit. On phones, open the menu to find My appointments.
4. Try **Hours** as the owner. Block a date, save and check its availability as a customer. **Reset** restores the fictional examples.

The sample studio runs in browser storage. No login or shared customer database is involved. **Log in** opens the separate hosted account system. Real booking requests require a privately provisioned studio owner. The public demo works even while the hosted API is asleep.

## Run locally with WSL or Linux

Use Node.js 24, npm and a regular user account. With nvm installed, `nvm install` in the project root selects the version in [.nvmrc](.nvmrc).

```bash
git clone https://github.com/captaink01/appointment-booking-system.git
cd appointment-booking-system
npm ci --prefix server
npm ci --prefix client
npm run sandbox --prefix server
```

In a second terminal at the project root, run `npm run dev --prefix client`. Open [localhost:5173](http://localhost:5173). Choose **Log in → Create an account** to try a database-backed visit. See [server setup](server/README.md) for the disposable owner's login and persistent database instructions.

## Architecture

```mermaid
flowchart LR
  UI[React 19 and TypeScript] -->|Demo| Local[Browser storage]
  UI -->|Account| Proxy[Vite or Vercel /api]
  Proxy --> API[Express 5]
  API --> Rules[Zod and scheduling service]
  Rules --> ORM[Prisma 7]
  ORM --> DB[(PostgreSQL)]
```

- [React interface](client/src/App.tsx) with React Router 7, responsive CSS, light and dark themes, and an interactive tour.
- [Scheduling service](server/src/services/scheduling.ts) shares one slot generator between reads and writes, uses the studio's timezone and checks the calendar again during each reservation.
- [Database constraints](server/prisma/migrations/20261201000000_booking_integrity/migration.sql) reject overlapping active appointments. Each booking records its service name and price.
- [Authentication](server/src/routes/authRoutes.ts) uses bcrypt, short-lived access tokens, rotating HttpOnly cookies and revocable sessions. The server checks ownership and role on protected requests.
- [Owner API](server/src/routes/ownerRoutes.ts) handles weekly hours, date exceptions, paginated searches, day and week calendars, visit counts and completed appointment value.

## Tests

Stop the sandbox before running browser tests. From the repository root, run the following after installing both dependency sets.

```bash
npm run build --prefix server
npm test --prefix server
npm run lint --prefix client
npm test --prefix client
npm run build --prefix client
(cd client && npx playwright install --with-deps chromium)
npm run e2e --prefix client
```

The [workflow](.github/workflows/checks.yml) runs on pull requests and pushes to main. The [API suite](server/test/api.test.ts) upgrades a legacy fixture in disposable PostgreSQL. The [browser suite](client/e2e/bookly.spec.ts) starts an empty database, migrates it and exercises the production client in desktop and phone-sized Chromium. Neither suite requires a hosted secret.

## Scope

One business, one simultaneous appointment, USD prices and one configurable business timezone. Customers can request a new time before a visit starts. A successful change releases the original slot and requires confirmation again. Existing visits remain on the calendar after a schedule change. Completed value is an estimate of service value. Payments, email delivery, password recovery, multiple staff and overnight working hours are outside the current scope.

[Client notes and photo credits](client/README.md) · [API and data model](server/README.md)
