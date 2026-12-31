# ADR-0006: When a round is corrected, and how levels move

- **Status:** Accepted
- **Date:** 2026-12-29, changed 2026-12-31: a round on paper

## Context

Rounds were corrected question by question, with two tries at each. A child who tripped once knew that the Pokémon was
lost and had no reason to finish, and one who needed a second try caught it all the same. Levels never moved from where
the school year put them, and a family could only see how it was going by reading the history.

## Decision

- **A round is corrected at the end,** with one answer per question. Until then nobody is told how it goes; then what
  failed is explained right there. All ten right catches the Pokémon.
- **Each family can change it per child** to correcting as they go. A round keeps the way it started with
  (`rounds.correction`, `rounds.tries`), whatever is chosen meanwhile.
- **There's no second try unless the family gives one.** Correcting as they go, a child can have up to three at each
  question, and one at a choice, whose second would be picking what's left. They're there to learn: only what's right
  first time counts for the Pokémon and for the level.
- **The API keeps the secret, not the page.** Until a round corrected at the end is over, its questions, the answer to
  each attempt, the history and the family's page say only what was answered (`solved: null`), never how it went.
- **A round can be done on paper, and is still that round.** The sheet has the questions that are left and a QR code with
  the round's address. Nothing is corrected on paper and no solutions are printed: the answers count once they're typed,
  as any others. The code opens nothing without the family's account.
- **Levels are worked out from the history, and stored nowhere.** Two rounds in a row with nine in ten right first time
  go up one, and two with half or fewer go down one. Only going up is announced. The child can still play any level.
- **Three weeks without practising a skill** puts "¿Te acuerdas?" on its tile. It's an invitation and nothing more.
- **The family sees** each skill's level, how the last five rounds went against the five before, and the mistakes made
  twice or more in thirty days, with real examples. They can put a skill first or out of sight for a child.

## Options considered

- **Two tries at the end too:** failing one and still catching it takes the meaning out of "all ten".
- **Keeping the level in a column:** quicker to read, but it's a second truth that a change of rules would leave behind.
- **A sheet with its solutions apart,** for an adult to correct: nothing of it would be in the history, which is where
  levels and mistakes come from.
- **Hiding the verdict in the browser only:** anyone could read it in the answer from the API.
- **Reviews that mix old questions into a round:** a round is of one skill and level, and the history counts on it.

## Consequences

- With one answer per question, a child who gets nine in ten right has a perfect round about one time in three, so
  regions open more slowly than when a second try counted.
- Rounds from before this are of the kind corrected as they go with two tries, which is how they were played, and what
  they caught stays caught.
- Changing the rules for levels moves every child's at once, from the same history.
- A mistake's id needs a name for the family (`packages/domain/src/mistakes.ts`); a test checks that none is missing.
