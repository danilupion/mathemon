# ADR-0001: Application stack

- **Status:** Accepted
- **Date:** 2026-12-28, changed 2026-12-29: no WebSocket until two children play each other

## Context

The first Mathemon was a Create React App client and an Express server on MongoDB, its shared code in a library no longer
maintained. The owner's newer projects share a stack and its tooling.

## Decision

- **Toolchain:** Node 26, pnpm 12, Turbo, TypeScript 7 strict and ESM through `@slango.configs/*`, oxlint (type-aware),
  Prettier, Vitest, Playwright.
- **Postgres**, with SQL migrations (dbmate) and typed queries (Kysely). No ORM.
- **API:** Fastify, the only code that touches Postgres. It also runs the battles, over plain requests
  ([ADR-0007](0007-battles.md)). When two children play each other it will hold their WebSocket.
- **Web:** Next.js with Panda CSS, on the same origin as the API (`/api`). It has no database access. Its few controls
  are the browser's own (`<dialog>`, `<details>`, inputs), styled in `apps/web/src/ui`: no component library.
- **Texts:** `packages/i18n`. Spanish only for now.
- **Auth:** Better Auth, inside the API, with Google (ADR-0004).
- **All logic that can be pure is, in `packages/domain`:** exercises, grading, levels and battle rules. The API
  stores and authorizes; the web app draws.

## Options considered

- **Ark UI and a shared `packages/ui`, as in the other projects:** nothing here needs more than the browser gives, and
  there's one web app to share it with. Worth another look if a control appears that the browser doesn't have.
- **A Vite single-page app served by the API:** one process less, and nothing here needs server rendering. The owner
  preferred the same frontend and API split as the other projects.
- **Socket.IO for quests, as before:** a plain WebSocket with messages checked by zod does the job with less; battles
  survive a lost connection because they're saved, not because the transport retries.

## Consequences

- Moving between the owner's projects costs nothing in tooling.
- Two processes to deploy, plus the migrations.
