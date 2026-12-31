# Learn Bookly by tracing one visit

Use the [WSL sandbox](../README.md#run-locally-with-wsl-or-linux) for these exercises. Open a client account in a normal browser window and the temporary studio owner in a private window. Use the Network tab to watch the requests. The sample studio on the landing page runs entirely in your browser, so it will never appear in the sandbox owner's queue.

## 1. Why could a closed studio accept an appointment?

The [previous booking route](https://github.com/captaink01/appointment-booking-system/blob/1e8c0eb/server/src/routes/appointmentRoutes.ts#L35-L51) compared hours and minutes. A 30-minute visit starting at 23:45 ends at 00:15 the next day. The old calculation saw a start after 09:00 and a finish before 17:00. It had discarded the date. A 09:10 request could also slip through a grid offering 09:00, 09:30 and 10:00.

[generateSlots](../server/src/lib/timeSlots.ts) builds the grid from the studio's opening time. [slotsFor and reserve](../server/src/services/scheduling.ts) use the same calculation for displaying and saving slots. Times arrive as ISO instants. Luxon interprets the weekday and opening hours in the configured business timezone. A calendar day can contain 23 or 25 hours, so tomorrow starts one calendar day later in that zone.

**Try it.** Run `npm test --prefix server` and read the midnight and daylight-saving tests. Predict the last possible start in a 09:00–17:00 window for a 30-minute service. Then check the assertion.

**Interview exercise.** Explain why client input is rechecked. Between looking at a time and pressing the button, the owner might close that day or another client might book it.

## 2. What if two customers submit together?

Suppose the calendar is empty and a haircut lasts 30 minutes. Both customers can see 10:00. Each is looking at a snapshot. The requirement is that **at most one active visit occupies any instant**.

| New visit against an existing 10:00–10:30 visit | Result |
| --- | --- |
| 09:30–10:00 | Allowed |
| 10:00–10:30 | Conflict |
| 10:15–10:45 | Conflict |
| 10:30–11:00 | Allowed |

The previous booking route used serializable isolation. Owner edits and working-hour changes followed other paths. Today, [edit](../server/src/services/scheduling.ts) takes a PostgreSQL advisory lock inside a transaction. Each writer waits for the previous one before reading the schedule. A second check in the [database](../server/prisma/migrations/20261201000000_booking_integrity/migration.sql) rejects intersecting active ranges even if a future writer forgets the application lock. The notation `[start,end)` means the end instant is available to the next customer.

**Try it.** Open [the integration tests](../server/test/api.test.ts) and find `Promise.all` around two bookings of different durations. Look for one HTTP 201 and one 409. The direct database write below it tests the second check.

**Interview exercise.** Draw what happens if both clients read before either commits. Explain the trade-off. One lock suits a single-chair studio. A multi-staff version needs separate resource IDs, locks and constraints for each staff member.

## 3. How can a failed reschedule preserve my original booking?

Deleting an appointment first creates a gap where the customer can lose both times. Bookly checks the customer ID and current status, excludes just that appointment when testing the destination, then updates one record. If the new time is taken, the transaction fails and the original row stays intact. A valid move returns to pending and uses the current service terms.

| Current state | Permitted next action |
| --- | --- |
| Pending | Confirm a future visit or cancel |
| Confirmed | Complete after the end time or cancel |
| Pending or confirmed, before the start | Customer can cancel or request a new time |
| Cancelled or completed | Closed to further changes |

The [owner API](../server/src/routes/ownerRoutes.ts) also validates all working intervals before replacing the schedule in one transaction. A break is represented by two working intervals. Changing hours affects new requests. Existing visits stay visible for the studio to manage.

**Try it.** Request a visit, confirm it as owner, then move it as the customer. Verify the new request is pending. Archive the service and look at its old visit. Its recorded name and price survive the archive.

**Interview exercise.** Describe atomicity using a reschedule. Explain why a column that only accepts four allowed status names still needs rules governing movement between them.

## 4. How does Bookly decide who can do what?

[Authentication](../server/src/routes/authRoutes.ts) verifies identity with bcrypt and issues a 15-minute access token plus a rotating seven-day refresh cookie. The browser keeps the access token in memory. The server stores a digest of the random refresh credential. A conditional update can consume a digest only once. Logout removes the session. [Middleware](../server/src/middleware/authMiddleware.ts) checks session validity and the current database role on each protected request. This costs a database read but makes revocation effective immediately.

[Authorization](../server/src/routes/appointmentRoutes.ts) checks the role and scopes each client visit to the signed-in user. A customer cannot promote themselves during registration. The browser's navigation is a usability feature. Permission checks still run on the server.

**Try it.** Sign in locally, reload a protected page and watch the refresh call. Sign out. Read the tests covering two clients and concurrent cookie rotation. Avoid putting passwords, cookies or unredacted network traces into a portfolio.

**Interview exercise.** Explain why hiding the owner menu would be insufficient. Describe how a fake browser-local owner can demonstrate the product without receiving a real studio session.

## 5. What can go wrong when fetching available times?

A Monday request can take longer than a Tuesday request. Without guarding the response, the app could display Monday's slots under Tuesday. The [React hook](../client/src/api/useLoad.ts) marks old requests inactive and associates responses with their selection. The [frontend test](../client/test/ui.test.tsx) deliberately resolves them out of order.

**Try it.** Run `npm test --prefix client`. Identify what would happen if the cleanup guard were removed. Then open [Book.tsx](../client/src/pages/Book.tsx) and trace the selected service, date and slot into the API call.

**Interview exercise.** Explain how React state and the database can disagree. TypeScript checks code during development. [Runtime schemas](../server/src/services/validation.ts) validate incoming JSON. The database enforces the final scheduling guarantee.

## 6. How do I know what reached production?

[Continuous integration](../.github/workflows/checks.yml) checks out a specific commit on a clean machine. It installs the lockfiles, builds both packages, runs an upgrade against temporary PostgreSQL, checks the React components and runs [Playwright](../client/e2e/bookly.spec.ts) against the production client build. Browser scenarios include a local demo with zero API traffic and signed-in visits that use the database.

**Try it.** Open GitHub Actions, select a successful run and expand each step. A commit SHA identifies that Git snapshot. For a safe practice change, create a branch with `git switch -c practice/booking-test`. Add a case for adjacent visits, run the tests, inspect `git diff` and review the proposed change before merging.

**Interview exercise.** Describe what CI proves and what still needs a hosted smoke check. A green run does not guarantee the hosting provider has the right database URI or owner configuration.

## A short portfolio demonstration

Start as a customer and book tomorrow. Switch roles and approve the request. Show the same confirmed visit from the customer side. Then show the concurrent booking test and explain why it expects two different HTTP responses. Be open about using AI to help implement the app. Practice explaining one failure, the design choice you made and the evidence that it works.
