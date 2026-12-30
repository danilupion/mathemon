-- migrate:up

-- Whether a round gave a part of a Poké Ball. Kept from now on, and not worked out from its answers: what it takes has
-- changed, and what a child has earned is never taken back.
ALTER TABLE app.encounters ADD COLUMN part boolean NOT NULL DEFAULT false;
GRANT INSERT (part) ON app.encounters TO mathemon_app;

-- Every round until now, by the rule there was: five right at first, unless it was of something mastered.
ALTER TABLE app.encounters DISABLE TRIGGER forbid_update;
UPDATE app.encounters e SET part = true
  FROM app.rounds r
 WHERE r.id = e.round_id AND r.kind = 'practice' AND NOT e.mastered
   AND (SELECT count(*) FROM app.questions q
          JOIN app.attempts a ON a.question_id = q.id AND a.number = 1 AND a.verdict = 'correct'
         WHERE q.round_id = r.id) >= 5;
ALTER TABLE app.encounters ENABLE TRIGGER forbid_update;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
