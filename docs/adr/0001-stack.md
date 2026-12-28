# ADR-0001: Application stack

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The first Mathemon was a Create React App client and an Express server on MongoDB, its shared code in a library no longer
maintained. The owner's newer projects share a stack and its tooling.

## Decision

- **Toolchain:** Node 26, pnpm 12, Turbo, TypeScript 7 strict and ESM through `@slango.configs/*`, oxlint (type-aware),
  Prettier, Vitest, Playwright.
- **Postgres**, with SQL migrations (dbmate) and typed queries (Kysely). No ORM.
- **API:** Fastify, the only code that touches Postgres. It also holds the quests' WebSocket, since the server runs the
  battles.
- **Web:** Next.js with Panda CSS and Ark UI, on the same origin as the API (`/api`). It has no database access.
- **Auth:** Better Auth, inside the API.
- **All logic that can be pure is, in `packages/domain`:** exercises, grading, levels and, later, battle rules. The API
  stores and authorizes; the web app draws.

## Options considered

- **A Vite single-page app served by the API:** one process less, and nothing here needs server rendering. The owner
  preferred the same frontend and API split as the other projects.
- **Socket.IO for quests, as before:** a plain WebSocket with messages checked by zod does the job with less; battles
  survive a lost connection because they're saved, not because the transport retries.

## Consequences

- Moving between the owner's projects costs nothing in tooling.
- Two processes to deploy, plus the migrations.
