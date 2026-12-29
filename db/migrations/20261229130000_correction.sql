-- migrate:up

-- When a round is corrected (packages/domain, round.ts, CORRECTIONS): all of it at the end, or each question as it's
-- answered. The family chooses for each child; a round keeps the one it started with, so changing it half way doesn't
-- give anything away. Every round until now was corrected as it went.
CREATE TYPE app.correction AS ENUM ('end', 'each');
GRANT USAGE ON TYPE app.correction TO mathemon_app;

ALTER TABLE app.children ADD COLUMN correction app.correction NOT NULL DEFAULT 'end';
ALTER TABLE app.rounds ADD COLUMN correction app.correction NOT NULL DEFAULT 'each';

GRANT UPDATE (correction) ON app.children TO mathemon_app;
GRANT INSERT (correction) ON app.rounds TO mathemon_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
