# ADR-0002: Database and isolation

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

Anyone can sign up, and what's kept is what children answered. A bug in one route must not show one family's children to
another. The history is the point of the app: it has to stay true for years while the exercises change.

## Decision

### 1. A family is the unit of isolation

An account belongs to one family (more than one adult can share it later). Children are profiles in a family, never
accounts. Every table has `family_id`, and rows reference their parents through keys that include it, so a row that
crosses families can't be stored.

### 2. Postgres decides what a request can reach

The API verifies the session, then runs every query in `withActor`, a transaction that first sets `app.user_id`. Row-level
security compares each row's family with that account's. Unset means nobody, and nobody sees anything.

### 3. Roles

| Role             | Used by                     | Can                                                         |
| ---------------- | --------------------------- | ----------------------------------------------------------- |
| `mathemon_owner` | Migrations only             | Owns every object; the running app never connects as it     |
| `mathemon_app`   | The API, signed-in requests | What its grants and the policies allow                      |
| `mathemon_auth`  | Sign-in, inside the API     | Only sign-in's own tables (schema `auth`); nothing in `app` |

The runtime roles own nothing and can't bypass row-level security. Grants go down to columns: times and attempt numbers
are the database's.

### 4. Deleting

Deleting a child deletes their rounds, answers and Pokédex. Deleting an account deletes its family with everything in it,
unless another adult still belongs to it. The database does both, so no code can leave half of it behind.

### 5. The history is kept whole, and never rewritten

- A question is stored as it was asked: prompt, kind of answer, solution, known mistakes and explanation. Its exercise,
  version and seed are kept too, but reading the history never depends on generating it again.
- Questions and answers can't be updated, by anyone. The API can't delete them one by one either; they go only with
  their child or family.
- The Pokémon met at the end of a round is a row of its own, one per round, and can't be changed either. The Pokédex is
  read from those rows.
- Tries are counted by the database and stop at the right answer or when the round ends.
- The verdict is worked out by the API with `packages/domain`: Postgres doesn't grade.

## Consequences

- A new table costs a policy, grants and tests; a test fails if one is missing from the list.
- Stored questions take space (about 1 to 2 KB each), which is nothing at this scale.
- A wrong solution that was shipped stays in the history as it was seen. Fixing it means asking again, not editing.
