# Plan

| Milestone                            | State               |
| ------------------------------------ | ------------------- |
| M1 Foundations                       | done                |
| M2 Live: accounts, practice, Pokédex | built, not yet live |
| M3 6th-year maths                    | not started         |
| M4 Adapting, and the parent's view   | not started         |
| M5 Quests                            | not started         |
| M6 Other subjects, printable sheets  | not started         |

## M1 Foundations

- The exercise engine: seeded questions, exact numbers, known mistakes, step-by-step explanations.
- The first Mathemon's exercises: additions, subtractions, times tables, multiplications and exact divisions, 33 levels
  from 1st to 6th year of primary.
- The database: families, children and the history, isolated per family.
- CI: lint, formatting, types, unit tests, builds, database tests, and generated files up to date.

## M2 Live

- Sign-up with a verified email, sign-in, password reset; adding, changing and deleting children; deleting the account.
- Practice rounds of ten questions with two tries each, corrected as they go; all ten right catches the Pokémon.
- The history, and the Pokédex (first generation).
- The API, the web app, end-to-end tests, the chart and the release pipeline.

## M3 6th-year maths

- The three blocks in the [brief](BRIEF.md#6th-year-maths).
- New kinds of answer: fraction, mixed number, comparison, choice, order, match, number line, shaded figure.
- Word problems from templates whose numbers always come out sensible.
- Divisions with a remainder.

## M4 Adapting, and the parent's view

- A level per child and skill that moves with recent answers; reviews of older skills; topics pinned or hidden.
- Progress by skill, and the mistakes that keep coming back.

## M5 Quests

- Battle rules as pure code; the server runs each battle over a WebSocket and saves every turn, so a reload or a deploy
  picks it up where it was.
- Routes with a boss, moves that ask harder questions, catching what you beat.

## M6 Other subjects, printable sheets

- English irregular verbs (short text) and Spanish morphology (marking words in a sentence).
- Any round as a sheet to print, with its solutions apart.

## To check with a teacher's eye

- The school year of each level in `packages/domain/src/catalogue/` is our reading of the usual Spanish syllabus, not
  taken from an official document. It only sets where a child starts.
