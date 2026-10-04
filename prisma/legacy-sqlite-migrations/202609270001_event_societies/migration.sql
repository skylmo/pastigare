CREATE TABLE "EventSociety" (
    "eventId" TEXT NOT NULL,
    "societyId" TEXT NOT NULL,
    PRIMARY KEY ("eventId", "societyId"),
    CONSTRAINT "EventSociety_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventSociety_societyId_fkey" FOREIGN KEY ("societyId") REFERENCES "Society" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "EventSociety_societyId_idx" ON "EventSociety"("societyId");
-- Preserve access to every existing order, including unfinished drafts.
INSERT INTO "EventSociety" ("eventId", "societyId") SELECT DISTINCT "eventId", "societyId" FROM "Booking";
UPDATE "Event" SET "status" = 'PUBLISHED' WHERE "status" = 'DRAFT';
