# CLAUDE.md

Maths exercises for children of any school year, with every answer kept, and Pokémon to catch along the way. Only maths:
don't propose or build other subjects.

- Scope: `docs/BRIEF.md` · Milestones and state: `docs/PLAN.md` · Decisions: `docs/adr/` (0001 stack, 0002 database and
  isolation, 0003 exercises, 0004 sign-in, 0005 Pokémon, 0006 correcting and levels, 0007 battles,
  0008 statistics)

## Non-negotiables

- **This repository is public: nothing about the operator's infrastructure goes in it**, in files, comments or commit
  messages: no cluster, host or registry names, addresses, or where the deployment's configuration lives.
- **No child's data, ever:** fixtures use obviously made-up nicknames ("Peque"). The app asks a child's nickname and
  school year and nothing else.
- **Statistics never say whose they are (ADR-0008):** no id, nickname or answer gets past `statistics/relay.ts`.
- **The server owns the questions.** The browser gets `forChild(question)`, never a solution, a seed or a verdict it
  could work out, and sends back only what the child typed.
- **Families are isolated by Postgres (ADR-0002).** Every new table gets `family_id`, composite foreign keys, RLS through
  `private.my_family`, explicit grants, and an entry in `packages/db/tests/isolation.spec.ts`.
- **What only an adult changes goes through `asAdult`,** which asks for the family's PIN (ADR-0004); the rest, through
  `signedIn`. What a child has caught or earned is never taken back by a new rule.
- **History is never rewritten.** Questions are kept whole. Skill, exercise and mistake ids are never renamed or reused,
  and an exercise whose output changes for the same seed gets a new `version` (a test pins them).
- **Numbers are exact:** `Rational`, never a float, from the exercise to the answer.
- **Pokémon images are never committed**; they're fetched when the app is built.
- **Git:** no commit, push or branch operations without explicit permission.

## Layout

- `packages/domain`: pure logic. `exercises/` (what can be asked), `catalogue/` (subjects, topics, skills, levels),
  `grading.ts` (kinds of answer), `content.ts` (what a question shows), `numbers.ts`, `round.ts`, `battle.ts`,
  `balls.ts`
- `packages/db`: Kysely, generated types, `withActor`; database tests in `packages/db/tests`
- `db/migrations/*.sql` (dbmate, forward-only) and `db/schema.sql` (generated dump; review it in every change)
- `apps/api`: Fastify, the only code touching Postgres (`auth/`, `family/`, `children/`, `rounds/`, `progress/`,
  `battles/`); its database tests are in `apps/api/tests`, and `dev/` stands in for Google in development and tests
- `apps/web`: Next.js and Panda CSS. Controls are the browser's own, styled in `src/ui`; no component library
- `packages/i18n`: every text (`messages/es.json`)
- `e2e`: Playwright on the standalone build, tablet and phone, with axe on every screen
- `helm-charts/mathemon`: the umbrella chart; each deployable (`db`, `apps/api`, `apps/web`) has its own `Dockerfile` and
  `helm-chart`

## Conventions

- TypeScript 7 strict via `@slango.configs/*`, ESM, no `any`. Tests next to the code as `*.spec.ts`.
- Dependencies: latest stable only, exact versions; pnpm's 3-day minimum release age applies.
- Migrations: SQL only, forward-only once shared, one concern each; then `pnpm db:migrate && pnpm db:types`.
- What children read is in Spanish as schools in Spain teach it: decimal comma, `×` and `:`, "me llevo 1".
- A change to a deployable needs a changeset (`pnpm release:note`) naming it, or its image isn't built.
- Markdown lines under 120 characters.
