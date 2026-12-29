# ADR-0005: Which Pokémon turns up

- **Status:** Accepted
- **Date:** 2026-12-28, changed 2026-12-29: regions open one by one, instead of by the exercise's school year

## Context

The first version had 151 Pokémon and picked among them by the skill's type. There are 1,025, in nine regions and in
families that evolve. Catching them should pace itself with what the child does: something new for a long time, a place
to be in, and a reason to try what's harder.

## Decision

- **A journey, one region at a time.** Everybody starts in Kanto, and a third of a region caught opens the next one
  (51 of Kanto's 151). At ten rounds a week with six perfect, that's a new region about every eight weeks.
- **A starter in each region:** on arriving, the child chooses one of its three, which counts as caught. It's an
  encounter without a round (`starter_of`).
- **Each skill is home to two types,** which its tile shows with how many are left to catch there, in the regions
  open. A Pokémon lives there if either of its types is one of them. `mascot`, the Pokémon that stands for the skill,
  is mainly of the first type, which gives the tile its colour.
- **One in four is just passing by,** of any type: the youngest have two skills, and would otherwise see four types.
- **Three in four are from the region where the child is,** and the rest from those they've been through.
- **How hard it is counts against the child's own level,** never the same for everyone. Above it, evolutions are
  likelier. Below it, once they've had three perfect rounds there, it only leads back to earlier regions and never opens
  a new one: easy sums aren't the way forward, but whoever still needs them travels as far as anyone.
- **Families in order.** An evolution turns up only once the one before it is caught. If the one before is from a region
  not open yet, it isn't waited for.
- **Legendary ones wait** until half their region is caught.
- **Nothing is repeated while something new is left,** and what's caught is never taken back, whatever region it's from.
- **The child chooses who keeps them company** among those they've caught, and changes it whenever they like. Until then
  it's their first starter or, without one, the last they caught.
- **Battles are against common ones:** the first of each family, never legendary, new ones likelier than known ones
  ([ADR-0007](0007-battles.md)).
- **The server decides,** from a seed and what the child has caught (`packages/domain/src/pokemon`).

## Options considered

- **A region for each school year of the exercises,** as first built: a hundred rounds of a 6th-year child left some
  fifty Pokémon scattered over six regions, none of them near complete, and nothing ever opened.
- **By the child's age or school year:** simpler to explain, but it rewards a birthday instead of the work.
- **Opening a region with all of the one before:** most children would never leave Kanto.
- **All of them from the start:** the same scattering, with nothing to look forward to.

## Consequences

- Region ids are kept with each starter: never renamed or reused.
- Every region can be reached, so the images of all of them are downloaded when the app is built.
- A new skill needs two types with some Pokémon in every region, and a mascot of the first; tests check it.
- "The child's own level" starts where their school year does and moves with their rounds
  ([ADR-0006](0006-correcting-and-levels.md)).
- Names and types are data in the code; a new generation is new rows and a region.
