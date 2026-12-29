# ADR-0005: Which Pokémon turns up

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The first version had 151 Pokémon and picked among them by the skill's type. There are 1,025, in nine regions and in
families that evolve. Catching them should pace itself with what the child learns: something new for a long time, and a
reason to try what's harder.

## Decision

- **Each school year brings a region:** 1st Kanto, 2nd Johto, 3rd Hoenn, 4th Sinnoh, 5th Teselia, 6th Kalos. Alola, Galar
  and Paldea wait for exercises of later years, and the Pokédex shows only the regions some exercise leads to.
- **The year is the exercise's, never the child's.** Harder exercises lead further whoever does them; a child who needs
  easier ones still has whole regions to complete, and nobody is told they're behind.
- **Half the time it comes from the exercise's own region,** and otherwise from an earlier one, so none is left behind.
- **Families in order.** An evolution turns up only once the one before it is caught; the harder the level, the likelier
  evolutions are. If the one before is from a later region, it isn't waited for.
- **Legendary ones wait** until half their region is caught.
- **Nothing is repeated while something new is left.**
- **Every skill and topic has a Pokémon that stands for it** (`mascot`, in the catalogue), with a reason a child can
  guess: Meowth for money, Slurpuff, a cake, for fractions. Its type gives the tile its colour. It's only its face: what
  turns up after a round follows the rules above.
- **The server decides,** from the round's seed and what the child has caught (`packages/domain/src/pokemon`).

## Options considered

- **By the child's age or school year:** simpler to explain, but it rewards a birthday instead of the work, and practising
  something harder would bring nothing.
- **Unlocking a region by completing the one before:** a child in 6th year would spend months in Kanto with exercises
  that are too easy, or never leave it.
- **All of them from the start:** a hundred rounds would leave a Pokédex with a tenth of everything and nothing complete.

## Consequences

- New exercises for secondary school open the remaining regions by themselves.
- The images of every region reached are downloaded when the app is built.
- Names and types are data in the code; a new generation is new rows and a region.
