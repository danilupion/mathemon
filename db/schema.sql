--
-- PostgreSQL database dump
--

\restrict schema

-- Dumped from database version 19.0 (Debian 19.0-2.pgdg13+1)
-- Dumped by pg_dump version 19.0 (Debian 19.0-2.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: app; Type: SCHEMA; Schema: -; Owner: mathemon_owner
--

CREATE SCHEMA app;


ALTER SCHEMA app OWNER TO mathemon_owner;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: mathemon_owner
--

CREATE SCHEMA auth;


ALTER SCHEMA auth OWNER TO mathemon_owner;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: mathemon_owner
--

CREATE SCHEMA private;


ALTER SCHEMA private OWNER TO mathemon_owner;

--
-- Name: correction; Type: TYPE; Schema: app; Owner: mathemon_owner
--

CREATE TYPE app.correction AS ENUM (
    'end',
    'each'
);


ALTER TYPE app.correction OWNER TO mathemon_owner;

--
-- Name: move; Type: TYPE; Schema: app; Owner: mathemon_owner
--

CREATE TYPE app.move AS ENUM (
    'attack',
    'strong',
    'defend'
);


ALTER TYPE app.move OWNER TO mathemon_owner;

--
-- Name: round_kind; Type: TYPE; Schema: app; Owner: mathemon_owner
--

CREATE TYPE app.round_kind AS ENUM (
    'practice',
    'quest'
);


ALTER TYPE app.round_kind OWNER TO mathemon_owner;

--
-- Name: skill_choice; Type: TYPE; Schema: app; Owner: mathemon_owner
--

CREATE TYPE app.skill_choice AS ENUM (
    'pinned',
    'hidden'
);


ALTER TYPE app.skill_choice OWNER TO mathemon_owner;

--
-- Name: verdict; Type: TYPE; Schema: app; Owner: mathemon_owner
--

CREATE TYPE app.verdict AS ENUM (
    'correct',
    'almost',
    'incorrect'
);


ALTER TYPE app.verdict OWNER TO mathemon_owner;

--
-- Name: create_family(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.create_family() RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  DECLARE
    actor uuid := private.current_user_id();
    family uuid;
  BEGIN
    IF actor IS NULL THEN
      RAISE EXCEPTION 'creating a family needs a signed-in account' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO app.families DEFAULT VALUES RETURNING id INTO family;
    INSERT INTO app.family_members (family_id, user_id) VALUES (family, actor);
    RETURN family;
  END
  $$;


ALTER FUNCTION private.create_family() OWNER TO mathemon_owner;

--
-- Name: current_user_id(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.current_user_id() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
    SET search_path TO ''
    AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;


ALTER FUNCTION private.current_user_id() OWNER TO mathemon_owner;

--
-- Name: delete_empty_family(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.delete_empty_family() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  BEGIN
    -- Two adults leaving at once wait for each other here, so the last one sees that nobody is left.
    PERFORM 1 FROM app.families f WHERE f.id = OLD.family_id FOR UPDATE;
    DELETE FROM app.families f
     WHERE f.id = OLD.family_id
       AND NOT EXISTS (SELECT 1 FROM app.family_members m WHERE m.family_id = OLD.family_id);
    RETURN NULL;
  END
  $$;


ALTER FUNCTION private.delete_empty_family() OWNER TO mathemon_owner;

--
-- Name: finish_round(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.finish_round() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
  BEGIN
    IF OLD.finished_at IS NOT NULL THEN
      RAISE EXCEPTION 'the round is already finished' USING ERRCODE = 'restrict_violation';
    END IF;
    NEW.finished_at := now();
    RETURN NEW;
  END
  $$;


ALTER FUNCTION private.finish_round() OWNER TO mathemon_owner;

--
-- Name: forbid_update(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.forbid_update() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
  BEGIN
    RAISE EXCEPTION '%.% is never rewritten', TG_TABLE_SCHEMA, TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END
  $$;


ALTER FUNCTION private.forbid_update() OWNER TO mathemon_owner;

--
-- Name: my_family(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.my_family() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$ SELECT m.family_id FROM app.family_members m WHERE m.user_id = private.current_user_id() $$;


ALTER FUNCTION private.my_family() OWNER TO mathemon_owner;

--
-- Name: next_attempt(); Type: FUNCTION; Schema: private; Owner: mathemon_owner
--

CREATE FUNCTION private.next_attempt() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


ALTER FUNCTION private.next_attempt() OWNER TO mathemon_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: attempts; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.attempts (
    id uuid DEFAULT uuidv7() NOT NULL,
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    question_id uuid NOT NULL,
    number smallint DEFAULT 0 NOT NULL,
    answer jsonb NOT NULL,
    verdict app.verdict NOT NULL,
    mistake text,
    duration_ms integer NOT NULL,
    answered_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attempts_answer_check CHECK ((answer ? 'kind'::text)),
    CONSTRAINT attempts_check CHECK (((mistake IS NULL) OR ((mistake <> ''::text) AND (verdict <> 'correct'::app.verdict)))),
    CONSTRAINT attempts_duration_ms_check CHECK ((duration_ms >= 0)),
    CONSTRAINT attempts_number_check CHECK ((number > 0))
);


ALTER TABLE app.attempts OWNER TO mathemon_owner;

--
-- Name: battles; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.battles (
    round_id uuid NOT NULL,
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    skill text NOT NULL,
    level smallint NOT NULL,
    fighter smallint NOT NULL,
    rival smallint NOT NULL,
    CONSTRAINT battles_fighter_check CHECK ((fighter > 0)),
    CONSTRAINT battles_level_check CHECK ((level > 0)),
    CONSTRAINT battles_rival_check CHECK ((rival > 0)),
    CONSTRAINT battles_skill_check CHECK ((skill <> ''::text))
);


ALTER TABLE app.battles OWNER TO mathemon_owner;

--
-- Name: children; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.children (
    id uuid DEFAULT uuidv7() NOT NULL,
    family_id uuid NOT NULL,
    nickname text NOT NULL,
    school_year smallint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    companion smallint,
    correction app.correction DEFAULT 'end'::app.correction NOT NULL,
    tries smallint DEFAULT 1 NOT NULL,
    battle_clock boolean DEFAULT true NOT NULL,
    CONSTRAINT children_companion_check CHECK ((companion > 0)),
    CONSTRAINT children_nickname_check CHECK (((nickname = btrim(nickname)) AND ((length(nickname) >= 1) AND (length(nickname) <= 30)))),
    CONSTRAINT children_school_year_check CHECK (((school_year >= 1) AND (school_year <= 10))),
    CONSTRAINT children_tries_check CHECK (((tries >= 1) AND (tries <= 3)))
);


ALTER TABLE app.children OWNER TO mathemon_owner;

--
-- Name: encounters; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.encounters (
    id uuid DEFAULT uuidv7() NOT NULL,
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    round_id uuid,
    species smallint NOT NULL,
    caught boolean NOT NULL,
    met_at timestamp with time zone DEFAULT now() NOT NULL,
    starter_of text,
    mastered boolean DEFAULT false NOT NULL,
    part boolean DEFAULT false NOT NULL,
    CONSTRAINT encounters_round_or_starter CHECK (((round_id IS NULL) = (starter_of IS NOT NULL))),
    CONSTRAINT encounters_species_check CHECK ((species > 0)),
    CONSTRAINT encounters_starter_is_caught CHECK (((starter_of IS NULL) OR caught)),
    CONSTRAINT encounters_starter_of_check CHECK ((starter_of <> ''::text))
);


ALTER TABLE app.encounters OWNER TO mathemon_owner;

--
-- Name: families; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.families (
    id uuid DEFAULT uuidv7() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    pin text,
    CONSTRAINT families_pin_check CHECK ((pin <> ''::text))
);


ALTER TABLE app.families OWNER TO mathemon_owner;

--
-- Name: family_members; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.family_members (
    family_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE app.family_members OWNER TO mathemon_owner;

--
-- Name: questions; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.questions (
    id uuid DEFAULT uuidv7() NOT NULL,
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    round_id uuid NOT NULL,
    "position" smallint NOT NULL,
    skill text NOT NULL,
    level smallint NOT NULL,
    exercise text NOT NULL,
    exercise_version smallint NOT NULL,
    seed text NOT NULL,
    prompt jsonb NOT NULL,
    response jsonb NOT NULL,
    solution jsonb NOT NULL,
    asked_at timestamp with time zone DEFAULT now() NOT NULL,
    move app.move,
    seconds smallint,
    CONSTRAINT questions_check CHECK (((solution ->> 'kind'::text) = (response ->> 'kind'::text))),
    CONSTRAINT questions_exercise_check CHECK ((exercise <> ''::text)),
    CONSTRAINT questions_exercise_version_check CHECK ((exercise_version > 0)),
    CONSTRAINT questions_level_check CHECK ((level > 0)),
    CONSTRAINT questions_only_battles_have_a_clock CHECK (((seconds IS NULL) OR (move IS NOT NULL))),
    CONSTRAINT questions_position_check CHECK (("position" > 0)),
    CONSTRAINT questions_prompt_check CHECK ((jsonb_typeof(prompt) = 'array'::text)),
    CONSTRAINT questions_response_check CHECK ((response ? 'kind'::text)),
    CONSTRAINT questions_seconds_check CHECK ((seconds > 0)),
    CONSTRAINT questions_skill_check CHECK ((skill <> ''::text))
);


ALTER TABLE app.questions OWNER TO mathemon_owner;

--
-- Name: rounds; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.rounds (
    id uuid DEFAULT uuidv7() NOT NULL,
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    kind app.round_kind NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    correction app.correction DEFAULT 'each'::app.correction NOT NULL,
    tries smallint DEFAULT 2 NOT NULL,
    CONSTRAINT rounds_tries_check CHECK (((tries >= 1) AND (tries <= 3))),
    CONSTRAINT rounds_tries_correction_check CHECK (((correction = 'each'::app.correction) OR (tries = 1)))
);


ALTER TABLE app.rounds OWNER TO mathemon_owner;

--
-- Name: skill_choices; Type: TABLE; Schema: app; Owner: mathemon_owner
--

CREATE TABLE app.skill_choices (
    family_id uuid NOT NULL,
    child_id uuid NOT NULL,
    skill text NOT NULL,
    choice app.skill_choice NOT NULL,
    CONSTRAINT skill_choices_skill_check CHECK ((skill <> ''::text))
);


ALTER TABLE app.skill_choices OWNER TO mathemon_owner;

--
-- Name: accounts; Type: TABLE; Schema: auth; Owner: mathemon_owner
--

CREATE TABLE auth.accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_id text NOT NULL,
    provider_id text NOT NULL,
    user_id uuid NOT NULL,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamp with time zone,
    refresh_token_expires_at timestamp with time zone,
    scope text,
    password text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


ALTER TABLE auth.accounts OWNER TO mathemon_owner;

--
-- Name: rate_limits; Type: TABLE; Schema: auth; Owner: mathemon_owner
--

CREATE TABLE auth.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    count integer NOT NULL,
    last_request bigint NOT NULL
);


ALTER TABLE auth.rate_limits OWNER TO mathemon_owner;

--
-- Name: COLUMN rate_limits.key; Type: COMMENT; Schema: auth; Owner: mathemon_owner
--

COMMENT ON COLUMN auth.rate_limits.key IS 'personal data';


--
-- Name: sessions; Type: TABLE; Schema: auth; Owner: mathemon_owner
--

CREATE TABLE auth.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    token text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    ip_address text,
    user_agent text,
    user_id uuid NOT NULL
);


ALTER TABLE auth.sessions OWNER TO mathemon_owner;

--
-- Name: COLUMN sessions.ip_address; Type: COMMENT; Schema: auth; Owner: mathemon_owner
--

COMMENT ON COLUMN auth.sessions.ip_address IS 'personal data';


--
-- Name: COLUMN sessions.user_agent; Type: COMMENT; Schema: auth; Owner: mathemon_owner
--

COMMENT ON COLUMN auth.sessions.user_agent IS 'personal data';


--
-- Name: users; Type: TABLE; Schema: auth; Owner: mathemon_owner
--

CREATE TABLE auth.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    email_verified boolean NOT NULL,
    image text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE auth.users OWNER TO mathemon_owner;

--
-- Name: COLUMN users.email; Type: COMMENT; Schema: auth; Owner: mathemon_owner
--

COMMENT ON COLUMN auth.users.email IS 'personal data';


--
-- Name: verifications; Type: TABLE; Schema: auth; Owner: mathemon_owner
--

CREATE TABLE auth.verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE auth.verifications OWNER TO mathemon_owner;

--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: mathemon_owner
--

CREATE TABLE public.schema_migrations (
    version character varying NOT NULL
);


ALTER TABLE public.schema_migrations OWNER TO mathemon_owner;

--
-- Name: attempts attempts_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.attempts
    ADD CONSTRAINT attempts_pkey PRIMARY KEY (id);


--
-- Name: attempts attempts_question_id_number_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.attempts
    ADD CONSTRAINT attempts_question_id_number_key UNIQUE (question_id, number);


--
-- Name: battles battles_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.battles
    ADD CONSTRAINT battles_pkey PRIMARY KEY (round_id);


--
-- Name: children children_family_id_id_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.children
    ADD CONSTRAINT children_family_id_id_key UNIQUE (family_id, id);


--
-- Name: children children_family_id_nickname_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.children
    ADD CONSTRAINT children_family_id_nickname_key UNIQUE (family_id, nickname);


--
-- Name: children children_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.children
    ADD CONSTRAINT children_pkey PRIMARY KEY (id);


--
-- Name: encounters encounters_one_starter; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.encounters
    ADD CONSTRAINT encounters_one_starter UNIQUE (family_id, child_id, starter_of);


--
-- Name: encounters encounters_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.encounters
    ADD CONSTRAINT encounters_pkey PRIMARY KEY (id);


--
-- Name: encounters encounters_round_id_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.encounters
    ADD CONSTRAINT encounters_round_id_key UNIQUE (round_id);


--
-- Name: families families_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.families
    ADD CONSTRAINT families_pkey PRIMARY KEY (id);


--
-- Name: family_members family_members_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.family_members
    ADD CONSTRAINT family_members_pkey PRIMARY KEY (family_id, user_id);


--
-- Name: family_members family_members_user_id_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.family_members
    ADD CONSTRAINT family_members_user_id_key UNIQUE (user_id);


--
-- Name: questions questions_family_id_child_id_id_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.questions
    ADD CONSTRAINT questions_family_id_child_id_id_key UNIQUE (family_id, child_id, id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: questions questions_round_id_position_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.questions
    ADD CONSTRAINT questions_round_id_position_key UNIQUE (round_id, "position");


--
-- Name: rounds rounds_family_id_child_id_id_key; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.rounds
    ADD CONSTRAINT rounds_family_id_child_id_id_key UNIQUE (family_id, child_id, id);


--
-- Name: rounds rounds_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.rounds
    ADD CONSTRAINT rounds_pkey PRIMARY KEY (id);


--
-- Name: skill_choices skill_choices_pkey; Type: CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.skill_choices
    ADD CONSTRAINT skill_choices_pkey PRIMARY KEY (family_id, child_id, skill);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_key_key; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.rate_limits
    ADD CONSTRAINT rate_limits_key_key UNIQUE (key);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_token_key; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_token_key UNIQUE (token);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: verifications verifications_pkey; Type: CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.verifications
    ADD CONSTRAINT verifications_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: mathemon_owner
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: attempts_by_child; Type: INDEX; Schema: app; Owner: mathemon_owner
--

CREATE INDEX attempts_by_child ON app.attempts USING btree (family_id, child_id, answered_at DESC);


--
-- Name: encounters_by_child; Type: INDEX; Schema: app; Owner: mathemon_owner
--

CREATE INDEX encounters_by_child ON app.encounters USING btree (family_id, child_id, species);


--
-- Name: questions_by_skill; Type: INDEX; Schema: app; Owner: mathemon_owner
--

CREATE INDEX questions_by_skill ON app.questions USING btree (family_id, child_id, skill, asked_at DESC);


--
-- Name: rounds_one_open_battle; Type: INDEX; Schema: app; Owner: mathemon_owner
--

CREATE UNIQUE INDEX rounds_one_open_battle ON app.rounds USING btree (family_id, child_id) WHERE ((kind = 'quest'::app.round_kind) AND (finished_at IS NULL));


--
-- Name: accounts_user_id_idx; Type: INDEX; Schema: auth; Owner: mathemon_owner
--

CREATE INDEX accounts_user_id_idx ON auth.accounts USING btree (user_id);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: auth; Owner: mathemon_owner
--

CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id);


--
-- Name: verifications_identifier_idx; Type: INDEX; Schema: auth; Owner: mathemon_owner
--

CREATE INDEX verifications_identifier_idx ON auth.verifications USING btree (identifier);


--
-- Name: family_members delete_empty_family; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER delete_empty_family AFTER DELETE ON app.family_members FOR EACH ROW EXECUTE FUNCTION private.delete_empty_family();


--
-- Name: rounds finish_round; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER finish_round BEFORE UPDATE ON app.rounds FOR EACH ROW EXECUTE FUNCTION private.finish_round();


--
-- Name: attempts forbid_update; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER forbid_update BEFORE UPDATE ON app.attempts FOR EACH ROW EXECUTE FUNCTION private.forbid_update();


--
-- Name: battles forbid_update; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER forbid_update BEFORE UPDATE ON app.battles FOR EACH ROW EXECUTE FUNCTION private.forbid_update();


--
-- Name: encounters forbid_update; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER forbid_update BEFORE UPDATE ON app.encounters FOR EACH ROW EXECUTE FUNCTION private.forbid_update();


--
-- Name: questions forbid_update; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER forbid_update BEFORE UPDATE ON app.questions FOR EACH ROW EXECUTE FUNCTION private.forbid_update();


--
-- Name: attempts next_attempt; Type: TRIGGER; Schema: app; Owner: mathemon_owner
--

CREATE TRIGGER next_attempt BEFORE INSERT ON app.attempts FOR EACH ROW EXECUTE FUNCTION private.next_attempt();


--
-- Name: attempts attempts_family_id_child_id_question_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.attempts
    ADD CONSTRAINT attempts_family_id_child_id_question_id_fkey FOREIGN KEY (family_id, child_id, question_id) REFERENCES app.questions(family_id, child_id, id) ON DELETE CASCADE;


--
-- Name: battles battles_family_id_child_id_round_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.battles
    ADD CONSTRAINT battles_family_id_child_id_round_id_fkey FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds(family_id, child_id, id) ON DELETE CASCADE;


--
-- Name: children children_family_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.children
    ADD CONSTRAINT children_family_id_fkey FOREIGN KEY (family_id) REFERENCES app.families(id) ON DELETE CASCADE;


--
-- Name: encounters encounters_child_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.encounters
    ADD CONSTRAINT encounters_child_fkey FOREIGN KEY (family_id, child_id) REFERENCES app.children(family_id, id) ON DELETE CASCADE;


--
-- Name: encounters encounters_family_id_child_id_round_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.encounters
    ADD CONSTRAINT encounters_family_id_child_id_round_id_fkey FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds(family_id, child_id, id) ON DELETE CASCADE;


--
-- Name: family_members family_members_family_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.family_members
    ADD CONSTRAINT family_members_family_id_fkey FOREIGN KEY (family_id) REFERENCES app.families(id) ON DELETE CASCADE;


--
-- Name: family_members family_members_user_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.family_members
    ADD CONSTRAINT family_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: questions questions_family_id_child_id_round_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.questions
    ADD CONSTRAINT questions_family_id_child_id_round_id_fkey FOREIGN KEY (family_id, child_id, round_id) REFERENCES app.rounds(family_id, child_id, id) ON DELETE CASCADE;


--
-- Name: rounds rounds_family_id_child_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.rounds
    ADD CONSTRAINT rounds_family_id_child_id_fkey FOREIGN KEY (family_id, child_id) REFERENCES app.children(family_id, id) ON DELETE CASCADE;


--
-- Name: skill_choices skill_choices_family_id_child_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: mathemon_owner
--

ALTER TABLE ONLY app.skill_choices
    ADD CONSTRAINT skill_choices_family_id_child_id_fkey FOREIGN KEY (family_id, child_id) REFERENCES app.children(family_id, id) ON DELETE CASCADE;


--
-- Name: accounts accounts_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.accounts
    ADD CONSTRAINT accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: mathemon_owner
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: attempts; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: battles; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.battles ENABLE ROW LEVEL SECURITY;

--
-- Name: children; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.children ENABLE ROW LEVEL SECURITY;

--
-- Name: encounters; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.encounters ENABLE ROW LEVEL SECURITY;

--
-- Name: families; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.families ENABLE ROW LEVEL SECURITY;

--
-- Name: family_members; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.family_members ENABLE ROW LEVEL SECURITY;

--
-- Name: attempts own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.attempts TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: battles own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.battles TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: children own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.children TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: encounters own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.encounters TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: families own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.families TO mathemon_app USING ((id = ( SELECT private.my_family() AS my_family)));


--
-- Name: family_members own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.family_members TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: questions own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.questions TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: rounds own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.rounds TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: skill_choices own_family; Type: POLICY; Schema: app; Owner: mathemon_owner
--

CREATE POLICY own_family ON app.skill_choices TO mathemon_app USING ((family_id = ( SELECT private.my_family() AS my_family))) WITH CHECK ((family_id = ( SELECT private.my_family() AS my_family)));


--
-- Name: questions; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.questions ENABLE ROW LEVEL SECURITY;

--
-- Name: rounds; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.rounds ENABLE ROW LEVEL SECURITY;

--
-- Name: skill_choices; Type: ROW SECURITY; Schema: app; Owner: mathemon_owner
--

ALTER TABLE app.skill_choices ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA app; Type: ACL; Schema: -; Owner: mathemon_owner
--

GRANT USAGE ON SCHEMA app TO mathemon_app;


--
-- Name: SCHEMA auth; Type: ACL; Schema: -; Owner: mathemon_owner
--

GRANT USAGE ON SCHEMA auth TO mathemon_auth;


--
-- Name: SCHEMA private; Type: ACL; Schema: -; Owner: mathemon_owner
--

GRANT USAGE ON SCHEMA private TO mathemon_app;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- Name: TYPE correction; Type: ACL; Schema: app; Owner: mathemon_owner
--

REVOKE ALL ON TYPE app.correction FROM PUBLIC;
GRANT ALL ON TYPE app.correction TO mathemon_app;


--
-- Name: TYPE move; Type: ACL; Schema: app; Owner: mathemon_owner
--

REVOKE ALL ON TYPE app.move FROM PUBLIC;
GRANT ALL ON TYPE app.move TO mathemon_app;


--
-- Name: TYPE round_kind; Type: ACL; Schema: app; Owner: mathemon_owner
--

REVOKE ALL ON TYPE app.round_kind FROM PUBLIC;
GRANT ALL ON TYPE app.round_kind TO mathemon_app;


--
-- Name: TYPE skill_choice; Type: ACL; Schema: app; Owner: mathemon_owner
--

REVOKE ALL ON TYPE app.skill_choice FROM PUBLIC;
GRANT ALL ON TYPE app.skill_choice TO mathemon_app;


--
-- Name: TYPE verdict; Type: ACL; Schema: app; Owner: mathemon_owner
--

REVOKE ALL ON TYPE app.verdict FROM PUBLIC;
GRANT ALL ON TYPE app.verdict TO mathemon_app;


--
-- Name: FUNCTION create_family(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.create_family() FROM PUBLIC;
GRANT ALL ON FUNCTION private.create_family() TO mathemon_app;


--
-- Name: FUNCTION current_user_id(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.current_user_id() FROM PUBLIC;
GRANT ALL ON FUNCTION private.current_user_id() TO mathemon_app;


--
-- Name: FUNCTION delete_empty_family(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.delete_empty_family() FROM PUBLIC;


--
-- Name: FUNCTION finish_round(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.finish_round() FROM PUBLIC;


--
-- Name: FUNCTION forbid_update(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.forbid_update() FROM PUBLIC;


--
-- Name: FUNCTION my_family(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.my_family() FROM PUBLIC;
GRANT ALL ON FUNCTION private.my_family() TO mathemon_app;


--
-- Name: FUNCTION next_attempt(); Type: ACL; Schema: private; Owner: mathemon_owner
--

REVOKE ALL ON FUNCTION private.next_attempt() FROM PUBLIC;


--
-- Name: TABLE attempts; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.family_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(family_id) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.child_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(child_id) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.question_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(question_id) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.answer; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(answer) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.verdict; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(verdict) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.mistake; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(mistake) ON TABLE app.attempts TO mathemon_app;


--
-- Name: COLUMN attempts.duration_ms; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(duration_ms) ON TABLE app.attempts TO mathemon_app;


--
-- Name: TABLE battles; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT,INSERT ON TABLE app.battles TO mathemon_app;


--
-- Name: TABLE children; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT,DELETE ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.family_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(family_id) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.nickname; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(nickname),UPDATE(nickname) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.school_year; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(school_year),UPDATE(school_year) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.companion; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(companion) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.correction; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(correction) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.tries; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(tries) ON TABLE app.children TO mathemon_app;


--
-- Name: COLUMN children.battle_clock; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(battle_clock) ON TABLE app.children TO mathemon_app;


--
-- Name: TABLE encounters; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.family_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(family_id) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.child_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(child_id) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.round_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(round_id) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.species; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(species) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.caught; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(caught) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.starter_of; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(starter_of) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.mastered; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(mastered) ON TABLE app.encounters TO mathemon_app;


--
-- Name: COLUMN encounters.part; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(part) ON TABLE app.encounters TO mathemon_app;


--
-- Name: TABLE families; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT,DELETE ON TABLE app.families TO mathemon_app;


--
-- Name: COLUMN families.pin; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(pin) ON TABLE app.families TO mathemon_app;


--
-- Name: TABLE family_members; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT ON TABLE app.family_members TO mathemon_app;


--
-- Name: TABLE questions; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.family_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(family_id) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.child_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(child_id) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.round_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(round_id) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions."position"; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT("position") ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.skill; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(skill) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.level; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(level) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.exercise; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(exercise) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.exercise_version; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(exercise_version) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.seed; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(seed) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.prompt; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(prompt) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.response; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(response) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.solution; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(solution) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.move; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(move) ON TABLE app.questions TO mathemon_app;


--
-- Name: COLUMN questions.seconds; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(seconds) ON TABLE app.questions TO mathemon_app;


--
-- Name: TABLE rounds; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.family_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(family_id) ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.child_id; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(child_id) ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.kind; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(kind) ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.finished_at; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(finished_at) ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.correction; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(correction) ON TABLE app.rounds TO mathemon_app;


--
-- Name: COLUMN rounds.tries; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT INSERT(tries) ON TABLE app.rounds TO mathemon_app;


--
-- Name: TABLE skill_choices; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE ON TABLE app.skill_choices TO mathemon_app;


--
-- Name: COLUMN skill_choices.choice; Type: ACL; Schema: app; Owner: mathemon_owner
--

GRANT UPDATE(choice) ON TABLE app.skill_choices TO mathemon_app;


--
-- Name: TABLE accounts; Type: ACL; Schema: auth; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.accounts TO mathemon_auth;


--
-- Name: TABLE rate_limits; Type: ACL; Schema: auth; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.rate_limits TO mathemon_auth;


--
-- Name: TABLE sessions; Type: ACL; Schema: auth; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.sessions TO mathemon_auth;


--
-- Name: TABLE users; Type: ACL; Schema: auth; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.users TO mathemon_auth;


--
-- Name: TABLE verifications; Type: ACL; Schema: auth; Owner: mathemon_owner
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.verifications TO mathemon_auth;


--
-- Name: DEFAULT PRIVILEGES FOR TYPES; Type: DEFAULT ACL; Schema: -; Owner: mathemon_owner
--

ALTER DEFAULT PRIVILEGES FOR ROLE mathemon_owner REVOKE ALL ON TYPES FROM PUBLIC;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: -; Owner: mathemon_owner
--

ALTER DEFAULT PRIVILEGES FOR ROLE mathemon_owner REVOKE ALL ON FUNCTIONS FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict schema

