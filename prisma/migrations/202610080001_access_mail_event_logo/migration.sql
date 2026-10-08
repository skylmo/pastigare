ALTER TABLE "Event" ADD COLUMN "logo" TEXT;
CREATE TABLE "MailLog" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "actorId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "entityId" TEXT NOT NULL,
 "recipient" TEXT NOT NULL,
 "status" TEXT NOT NULL,
 "diagnostic" TEXT NOT NULL DEFAULT '',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "MailLog_actorId_createdAt_idx" ON "MailLog"("actorId", "createdAt");
CREATE INDEX "MailLog_entityId_createdAt_idx" ON "MailLog"("entityId", "createdAt");
