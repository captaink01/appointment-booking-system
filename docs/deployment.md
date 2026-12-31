# Deploying a single Bookly studio

The public sample studio needs only the static web build. Its customer and owner views use synthetic, browser-local data. Account-backed requests depend on PostgreSQL, the API and a privately provisioned owner.

## Existing installation

- Before applying changes to a database containing real appointments, snapshot it and rehearse the upgrade on a copy. Check for overlapping pending or confirmed visits. The migration aborts on conflicts, leaving both rows for review. Resolve the business decision with the studio before retrying.
- The initial Prisma migration must already be tracked on existing installations. Review `npx prisma7 migrate status` in `server`. Never mark an unverified schema as applied. Fresh databases receive both migrations.
- The [upgrade SQL](../server/prisma/migrations/20261201000000_booking_integrity/migration.sql) preserves identifiers, rounds catalogue prices to cents and backfills old appointments with the current catalogue price and name. Historical prices cannot be recovered from the old schema. Existing times keep their UTC interpretation. Check the weekday schedule before changing the business timezone.
- Old bearer tokens stop working. The published sample emails cannot sign in or register, and the HTTP seed route is gone. Confirm any personal records for the former demo accounts are handled according to your retention policy.

## Render API

Use `server` as the root, Node 24, build command `npm ci --include=dev && npm run build`, start command `npm start` and health path `/health`. The [production entry point](../server/src/index.ts) runs `prisma7 migrate deploy` before listening. Give the deployment a migration-capable PostgreSQL connection. For Neon, use a trusted TLS connection and a direct connection for migrations.

| Server variable | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URI supplied by the provider |
| JWT_SECRET | Private access signing key. Generate with `openssl rand -hex 32` |
| CORS_ORIGIN | Full browser origin, normally `https://appointment-booking-system-gamma-three.vercel.app` |
| NODE_ENV | `production` enables secure cookies and deployment migrations. Render is also detected automatically. |
| BUSINESS_TIMEZONE | IANA name, for example `Africa/Lagos`. Defaults to UTC for compatibility. |
| TRUST_PROXY_HOPS | Defaults to 1 in production. Verify the actual proxy chain and rate-limit identity. |
| PORT | Supplied by Render |

### Enable real requests

If `/api/config` returns `"accepting":false`, the public sample remains usable and the account booking form is paused. In the Render service's **Environment** settings, set **OWNER_EMAIL** to a private email and **OWNER_PASSWORD** to a unique password of at least 12 characters and at most 72 bytes. Use the hosting secret controls. Never place these values in Git, the browser build or a chat.

Redeploy once. The provisioning transaction replaces the original public owner identity on the same row, preserving working hours. It can create a first owner on a fresh database. An existing client is never promoted and an already private owner's password remains unchanged. Once sign-in works, remove both provisioning variables and redeploy. Use **Hours** to review the schedule. Provisioning will not recreate intentionally removed hours for an existing owner.

## Vercel web client

Use root `client`, Node 24, `npm ci`, `npm run build` and output `dist`. Enable Vercel system environment variables so preview builds hide login and signup. The [rewrite rules](../client/vercel.json) forward `/api` to the Render deployment before serving the single-page fallback. A fork needs its own upstream and allowed origin. No VITE_API_URL or frontend secrets are required.

## Checks and recovery

```bash
curl -fsS https://appointment-booking-system-9jpa.onrender.com/health
curl -fsS https://appointment-booking-system-gamma-three.vercel.app/api/health
curl -fsS https://appointment-booking-system-gamma-three.vercel.app/api/config
```

Readiness queries the session table. Look for `ready` on both paths. Test login, booking and cancellation in a staging database. Check a deep link after reload. A sleeping host may take longer than the proxy timeout on the first attempt.

For a failed rollout, pause traffic to writes, capture logs and inspect the migration record before retrying. A failed transaction leaves the earlier schema intact. After a committed upgrade prefer a compatible forward fix. Older code cannot populate required booking snapshots. Restore a matched code and database version on a separate instance and reconcile later writes before directing traffic there.

Before onboarding paying clients, add account recovery and verified email ownership, establish backup and restore drills, instrument failed requests and agree on privacy and data retention. Multi-instance deployments need a shared rate-limit store. The sample is a portfolio project for one studio and does not handle medical records or payments.
