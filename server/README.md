# Bookly API

Start at the [project README](../README.md) for the WSL sandbox. The sandbox starts a disposable PostgreSQL 17 database on loopback port 55437 with its own credentials and signing secret. Its temporary studio owner is `studio@example.test` with password `ephemeral-studio`. These values exist only in the local test harness. Stop the process with Ctrl+C. Sandbox accounts disappear when the server stops.

## Persistent local data

1. Create an empty local PostgreSQL database and a dedicated role with migration permissions. From `server`, run `npm ci` and `cp .env.example .env`.
2. Set `DATABASE_URL` in the ignored environment file. Generate an independent `JWT_SECRET` using `openssl rand -hex 32`. Keep it private.
3. Run `npm run migrate`. Provide `OWNER_EMAIL` and `OWNER_PASSWORD` locally and run `npm run seed` once. The password must be at least 12 characters and at most 72 bytes. Remove the provisioning variables afterward.
4. Run `npm run dev` and follow the [web client instructions](../client/README.md). Open localhost:5173. Avoid pointing a local client at a live API during development.

## HTTP endpoints

All routes below use the `/api` prefix. Protected routes require a Bearer access token. Refresh and logout use the HttpOnly cookie.

| Access | Method and path | Purpose |
| --- | --- | --- |
| Public | GET /health, /config, /services | Readiness, timezone, booking status and active catalogue |
| Public | GET /availability?serviceId=1&date=2032-01-05 | Available starts as UTC instants |
| Public | POST /auth/register, /auth/login | Create a client or sign in |
| Session | POST /auth/refresh, /auth/logout | Rotate or revoke a session |
| Client | POST /appointments | Request a serviceId and ISO startTime with offset |
| Client | GET /appointments/mine?page=1 | Personal history, 20 per page |
| Client | GET /availability/reschedule/:id?date=2032-01-05 | Availability excluding the client's original visit |
| Client | PATCH /appointments/:id/reschedule, /appointments/:id/cancel | Move a visit or release a slot |
| Owner | GET /owner/summary, /owner/customers | Metrics and customer history search |
| Owner | GET /owner/appointments | Search by q, customer, status, date, days or page |
| Owner | PATCH /owner/appointments/:id | Confirm, complete or cancel |
| Owner | GET, POST /owner/services | Full catalogue and creation |
| Owner | PUT, DELETE /owner/services/:id | Update, archive or remove an unused service |
| Owner | GET, PUT /owner/availability | Weekly intervals and blocked dates |

The [schema](prisma/schema.prisma) relates users and services through appointments. Availability belongs to the owner. Closures and the active appointment exclusion constraint cover one studio. A session digest identifies a rotating credential. [Migrations](prisma/migrations) include PostgreSQL constraints beyond those expressible in the Prisma model.

The API returns an error string with a matching HTTP status. A 409 on reservation means another time should be selected. Unexpected failures return a request ID to match with server logs. The public seed route was removed. See [deployment notes](../docs/deployment.md) for the upgrade path.
