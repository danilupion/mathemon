-- migrate:up

-- The history (ADR-0002 §4): every round a child played, every question as it was asked, and every answer they gave.
-- Questions keep their whole content, not just where it came from, so they read the same whatever the exercises become.

CREATE TYPE app.round_kind AS ENUM ('practice', 'quest');
-- packages/domain, grading.ts (VERDICTS).
CREATE TYPE app.verdict AS ENUM ('correct', 'almost', 'incorrect');
GRANT USAGE ON TYPE app.round_kind, app.verdict TO mathemon_app;

CREATE TABLE app.rounds (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  family_id   uuid NOT NULL,
  child_id    uuid NOT NULL,
  kind        app.round_kind NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  FOREIGN KEY (family_id, child_id) REFERENCES app.children (family_id, id) ON DELETE CASCADE,
  UNIQUE (family_id, child_id, id)
);

CREATE TABLE app.questions (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  family_id        uuid NOT NULL,
  child_id         uuid NOT NULL,
  round_id         uuid NOT NULL,
  position         smallint NOT NULL CHECK (position > 0),
  skill            text NOT NULL CHECK (skill <> ''),
  level            smallint NOT NULL CHECK (level > 0),
  -- Where it came from: the same three always generate the same question.
  exercise         text NOT NULL CHECK (exercise <> ''),
  exercise_version smallint NOT NULL CHECK (exercise_version > 0),
  seed             text NOT NULL,
  prompt           jsonb NOT NULL CHECK (jsonb_typeof(prompt) = 'array'),
  response         jsonb NOT NULL CHECK (response ? 'kind'),
  solution         jsonb NOT NULL CHECK (solution ->> 'kind' = response ->> 'kind'),
  asked_at         timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds (family_id, child_id, id) ON DELETE CASCADE,
  UNIQUE (family_id, child_id, id),
  UNIQUE (round_id, position)
);
CREATE INDEX questions_by_skill ON app.questions (family_id, child_id, skill, asked_at DESC);

CREATE TABLE app.attempts (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  family_id   uuid NOT NULL,
  child_id    uuid NOT NULL,
  question_id uuid NOT NULL,
  number      smallint NOT NULL DEFAULT 0 CHECK (number > 0),   -- 1 is the first try; the trigger below counts
  answer      jsonb NOT NULL CHECK (answer ? 'kind'),
  verdict     app.verdict NOT NULL,
  mistake     text CHECK (mistake IS NULL OR (mistake <> '' AND verdict <> 'correct')),
  duration_ms integer NOT NULL CHECK (duration_ms >= 0),
  answered_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (family_id, child_id, question_id)
    REFERENCES app.questions (family_id, child_id, id) ON DELETE CASCADE,
  UNIQUE (question_id, number)
);
CREATE INDEX attempts_by_child ON app.attempts (family_id, child_id, answered_at DESC);

-- A round ends once, now, and by itself: nothing else about it changes.
CREATE FUNCTION private.finish_round() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = ''
  AS $$
  BEGIN
    IF OLD.finished_at IS NOT NULL THEN
      RAISE EXCEPTION 'the round is already finished' USING ERRCODE = 'restrict_violation';
    END IF;
    NEW.finished_at := now();
    RETURN NEW;
  END
  $$;

-- Tries are counted here, and stop at a right answer or with the round, once the solution can be seen. Locking the round
-- makes two tries at once, or a try while the round is finishing, wait for each other.
CREATE FUNCTION private.next_attempt() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = ''
  AS $$
  DECLARE
    finished timestamptz;
    solved boolean;
  BEGIN
    SELECT r.finished_at INTO finished
      FROM app.questions q JOIN app.rounds r ON r.id = q.round_id
     WHERE q.id = NEW.question_id AND q.family_id = NEW.family_id AND q.child_id = NEW.child_id
       FOR UPDATE OF r;
    IF finished IS NOT NULL THEN
      RAISE EXCEPTION 'the round is already finished' USING ERRCODE = 'restrict_violation';
    END IF;
    SELECT coalesce(max(a.number), 0) + 1, coalesce(bool_or(a.verdict = 'correct'), false)
      INTO NEW.number, solved
      FROM app.attempts a
     WHERE a.question_id = NEW.question_id AND a.family_id = NEW.family_id;
    IF solved THEN
      RAISE EXCEPTION 'the question is already solved' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
  END
  $$;

CREATE TRIGGER finish_round BEFORE UPDATE ON app.rounds FOR EACH ROW EXECUTE FUNCTION private.finish_round();
CREATE TRIGGER forbid_update BEFORE UPDATE ON app.questions FOR EACH ROW EXECUTE FUNCTION private.forbid_update();
CREATE TRIGGER forbid_update BEFORE UPDATE ON app.attempts FOR EACH ROW EXECUTE FUNCTION private.forbid_update();
CREATE TRIGGER next_attempt BEFORE INSERT ON app.attempts FOR EACH ROW EXECUTE FUNCTION private.next_attempt();

ALTER TABLE app.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.attempts ENABLE ROW LEVEL SECURITY;

-- Times and attempt numbers are the database's: no INSERT grant names them.
GRANT SELECT, INSERT (family_id, child_id, kind), UPDATE (finished_at) ON app.rounds TO mathemon_app;
CREATE POLICY own_family ON app.rounds TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

GRANT SELECT, INSERT (family_id, child_id, round_id, position, skill, level, exercise, exercise_version, seed, prompt,
  response, solution) ON app.questions TO mathemon_app;
CREATE POLICY own_family ON app.questions TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

GRANT SELECT, INSERT (family_id, child_id, question_id, answer, verdict, mistake, duration_ms)
  ON app.attempts TO mathemon_app;
CREATE POLICY own_family ON app.attempts TO mathemon_app
  USING (family_id = (SELECT private.my_family()))
  WITH CHECK (family_id = (SELECT private.my_family()));

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
