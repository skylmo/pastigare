ALTER TABLE "Event" ADD COLUMN "registrationToken" TEXT NOT NULL DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX "Event_registrationToken_key" ON "Event"("registrationToken");
