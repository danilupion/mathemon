# Mathemon

School exercises for children, with every answer kept, and Pokémon to catch along the way. It started with the four
operations; it's being rebuilt to hold any subject and any school year.

- What it is and what it must respect: [docs/BRIEF.md](docs/BRIEF.md)
- Milestones and where it stands: [docs/PLAN.md](docs/PLAN.md)
- Decisions: [docs/adr/](docs/adr/)

## Development

Node 26 (`.nvmrc`), pnpm 12 and Docker.

```bash
pnpm install
cp .env.example .env
pnpm db:up && pnpm db:migrate   # Postgres on 127.0.0.1:5439
pnpm build && pnpm test && pnpm test:db
pnpm dev                        # http://localhost:3000; a stand-in for Google signs you in as anyone
```

The first build downloads the Pokémon's images, which aren't in this repository. The end-to-end tests need their browser
once: `pnpm --filter @mathemon/e2e exec playwright install --only-shell chromium`.

| Command                                                     | What it does                                                          |
| ----------------------------------------------------------- | --------------------------------------------------------------------- |
| `pnpm build` · `pnpm build:check` · `pnpm test`             | Build · type check · unit tests                                       |
| `pnpm lint` · `pnpm format`                                 | oxlint (type-aware) and Markdown · Prettier                           |
| `pnpm test:db`                                              | Isolation and history rules, on a test database rebuilt from scratch  |
| `pnpm test:e2e`                                             | The whole app in a browser, on a tablet and a phone                   |
| `pnpm lint:charts`                                          | The Helm charts (needs Helm)                                          |
| `pnpm db:migrate` · `pnpm db:new <name>` · `pnpm db:status` | Apply migrations (refreshes `db/schema.sql`) · new migration · status |
| `pnpm db:types`                                             | Kysely's types, from the migrated database                            |

## Adding an exercise

1. Write it in `packages/domain/src/exercises/`: `defineExercise` with an id, a version, its parameters and a
   `generate` that turns them and a seeded `rng` into a prompt, a solution, the mistakes worth recognizing and a
   step-by-step explanation.
2. List it in a skill's levels in `packages/domain/src/catalogue/`. A new skill, topic or subject is an entry there too,
   with the two types of Pokémon that live there and the one that stands for it.

The catalogue's tests then ask it hundreds of questions and check each one. See
[ADR-0003](docs/adr/0003-exercises.md).

## Releasing

`pnpm release:note` with every change to a deployable. After CI passes on `main`, the release workflow bumps the
versions, builds the images that changed (migrations, API, web app) and writes their tags into
`helm-charts/mathemon/values.yaml`.

A deployment gives the chart its host, gateway, registry and secrets; `helm-charts/mathemon/ci/example-values.yaml` has
one of everything. It needs Postgres with the three roles in `db/local/init.sh`, an OAuth client of Google's
([ADR-0004](docs/adr/0004-sign-in.md)), and the name and email of whoever runs it, which the privacy page shows.
Visits are counted with Plausible if it's given one ([ADR-0008](docs/adr/0008-statistics.md)).

## License

MIT for the code. Pokémon and Pokémon character names are trademarks of Nintendo, Creatures Inc. and GAME FREAK inc.;
this project isn't affiliated with them, and their images aren't in this repository.
