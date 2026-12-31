BEGIN;
-- Existing times are UTC without time zone. Keep the same representation.
ALTER TABLE "Service" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false,
  ALTER COLUMN price TYPE DECIMAL(12,2) USING round(price::numeric,2),
  ADD CONSTRAINT valid_service CHECK (duration BETWEEN 1 AND 1440 AND price >= 0) NOT VALID;
ALTER TABLE "Appointment" ADD COLUMN "bookedPrice" DECIMAL(12,2),
  ADD COLUMN "bookedName" TEXT;
UPDATE "Appointment" a SET "bookedPrice"=s.price, "bookedName"=s.name
  FROM "Service" s WHERE a."serviceId"=s.id;
ALTER TABLE "Appointment" ALTER COLUMN "bookedPrice" SET NOT NULL,
  ALTER COLUMN "bookedName" SET NOT NULL,
  ADD CONSTRAINT positive_interval CHECK ("startTime" < "endTime") NOT VALID;
-- Half-open intervals allow adjoining appointments. Existing conflicts abort the
-- upgrade for operator review instead of silently cancelling either booking.
ALTER TABLE "Appointment" ADD CONSTRAINT no_overlap EXCLUDE USING gist
  (tsrange("startTime","endTime",'[)') WITH &&)
  WHERE (status IN ('PENDING','CONFIRMED'));
ALTER TABLE "Availability" ADD CONSTRAINT valid_hours CHECK (
  "dayOfWeek" BETWEEN 0 AND 6 AND "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  AND "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND "startTime"<"endTime") NOT VALID;
CREATE INDEX "Appointment_userId_startTime_idx" ON "Appointment"("userId","startTime");
CREATE INDEX "Appointment_startTime_idx" ON "Appointment"("startTime");
CREATE INDEX "Appointment_serviceId_idx" ON "Appointment"("serviceId");
CREATE INDEX "Availability_ownerId_dayOfWeek_idx" ON "Availability"("ownerId","dayOfWeek");
CREATE TABLE "Closure" ("date" TEXT PRIMARY KEY);
CREATE TABLE "Session" (
  id TEXT PRIMARY KEY, digest TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL,
  "userId" INTEGER NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Session_digest_key" ON "Session"(digest);
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
COMMIT;
