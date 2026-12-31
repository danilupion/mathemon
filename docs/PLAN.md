# Plan

| Milestone                            | State       |
| ------------------------------------ | ----------- |
| M1 Foundations                       | done        |
| M2 Live: accounts, practice, Pokédex | done        |
| M3 6th-year maths                    | done        |
| Lobby, logo and icons                | done        |
| A journey through the regions        | done        |
| M4 Adapting, and the parent's view   | done        |
| M5 Battles                           | done        |
| M5b A league in each region          | not started |
| M6 A round on paper                  | done        |

## M1 Foundations

- The exercise engine: seeded questions, exact numbers, known mistakes, step-by-step explanations.
- The first Mathemon's exercises: additions, subtractions, times tables, multiplications and exact divisions, 33 levels
  from 1st to 6th year of primary.
- The database: families, children and the history, isolated per family.
- CI: lint, formatting, types, unit tests, builds, database tests, and generated files up to date.

## M2 Live

- Signing up and in with Google; adding, changing and deleting children; deleting the account.
- Practice rounds of ten questions with two tries each, corrected as they go; all ten right catches the Pokémon.
- The history, and the Pokédex (first generation).
- The API, the web app, end-to-end tests, the chart and the release pipeline.

## M3 6th-year maths

- The three blocks in the [brief](BRIEF.md#6th-year-maths): 14 skills and 55 levels, from 4th to 6th year.
- New kinds of answer: a fraction or mixed number, several numbers, a choice, and putting things in their place (an
  order, pairs, points of a number line, gaps of a table).
- Word problems from templates whose numbers always come out sensible.
- Divisions with a remainder.
- Pokémon from more regions than the first, and families met in order ([ADR-0005](adr/0005-pokemon.md)).

## Lobby, logo and icons

- The child's page is a few coloured tiles, each with its Pokémon, and one tap starts a round: the four operations have
  the ones they had in the first Mathemon. Topics come first when there are several, and levels are behind a button.
- A Pokémon of the child's greets them, and stands for them where they choose who plays.
- A ball with a plus on its button is the logo, the browser tab's icon and the home screen's. To be looked at again.
- A link that's shared shows a card: the meadow with four Pokémon, drawn when the app is built. It's the same for every
  page, so it says nothing of whoever shares it.

## A journey through the regions

- Regions open one by one, with a starter to choose in each; every skill is home to two types, and says how many are
  left there; each child chooses who keeps them company ([ADR-0005](adr/0005-pokemon.md)).
- A place to learn without being asked: the times tables, to read and to cover up, and how each skill is done, with
  as many solved examples as anyone wants. A new skill is there by itself; anything else is a page of its own.
- The times tables are all 2nd year's.
- One way in with Google ([ADR-0004](adr/0004-sign-in.md)).

## M4 Adapting, and the parent's view

- Rounds are corrected at the end, with what failed explained there, or as they go: each family chooses for each child,
  and whether they get more than one try ([ADR-0006](adr/0006-correcting-and-levels.md)).
- A level per child and skill that moves with their latest rounds, and a reminder of what they haven't practised lately.
- A page for the family about each child: how each skill goes, the mistakes that keep coming back, with examples, and
  which skills come first or stay out of sight.

## M5 Battles

- One battle against a wild Pokémon, with a skill and a Pokémon of the child's choice: attacks, a strong one, defences,
  hearts, and a clock that the family can stop ([ADR-0007](adr/0007-battles.md)).
- Poké Balls, a part for each good round of practice, to catch the ones that are beaten.
- Still drawings that move a little, and not at all for whoever asked their device for less motion.
- Visits are counted, without saying whose they are ([ADR-0008](adr/0008-statistics.md)).
- After a review of the rules and of the security: what's mastered or caught up with brings nothing new
  ([ADR-0005](adr/0005-pokemon.md)), a PIN for the adults' pages and signing out everywhere
  ([ADR-0004](adr/0004-sign-in.md)).

## M5b A league in each region

- Several battles in a row with a boss at the end; losing one goes back to the start.
- To settle: one child against another. The idea is that the winner gets a copy, and the loser's Pokémon goes away until
  a round with everything right brings it back.
- To settle: moving drawings, and a character for the child.

## M6 A round on paper

- A button in a round prints what's left of it, with the numbers it has on the screen and room to work it out. A QR code
  leads back to that round, to write the answers; whoever doesn't, loses nothing
  ([ADR-0006](adr/0006-correcting-and-levels.md)).

## To check with a teacher's eye

- The school year of each level in `packages/domain/src/catalogue/` is our reading of the usual Spanish syllabus, not
  taken from an official document. It only sets where a child starts.
