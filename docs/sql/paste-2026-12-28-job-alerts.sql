-- Paste once in Supabase > SQL Editor > New query > Run.
-- Job alerts with no account: src/lib/alerts.ts, POST /api/alerts. Additive only, safe to run twice.
-- One tiny table (a row per email + role + place). Until it's applied the card shows but
-- saving answers "couldn't save that".

CREATE TABLE IF NOT EXISTS "job_alerts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "place" TEXT NOT NULL DEFAULT '',
    "ref" TEXT NOT NULL DEFAULT 'direct',
    "landing" TEXT,
    "consentVersion" TEXT NOT NULL,
    "confirmSentAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "lastSentAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "job_alerts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "job_alerts_email_role_place_key" ON "job_alerts"("email", "role", "place");
CREATE INDEX IF NOT EXISTS "job_alerts_confirmedAt_idx" ON "job_alerts"("confirmedAt");
ALTER TABLE "job_alerts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "job_alerts" FROM anon, authenticated;
