DROP INDEX "Booking_eventId_societyId_key";
ALTER TABLE "Booking" ADD COLUMN "draftKey" TEXT;
UPDATE "Booking" SET "draftKey" = "eventId" || ':' || "societyId" WHERE "status" = 'DRAFT';
CREATE UNIQUE INDEX "Booking_draftKey_key" ON "Booking"("draftKey");
CREATE INDEX "Booking_eventId_societyId_idx" ON "Booking"("eventId", "societyId");
