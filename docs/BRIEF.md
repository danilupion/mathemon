# Brief

## What it is

A web app where children practise what they're learning at school and catch Pokémon as they get it right. A parent opens
an account and adds their children; each child practises at their own level, and everything they answer is kept, so
both can see what goes well and what to go over.

The first Mathemon (2022) had the four operations and the times tables, a Pokédex, and an unfinished battle mode. This
is a rewrite that keeps the idea and starts with an empty database.

## What it must do

1. **Practise.** Rounds of exercises by skill and level, corrected with the steps to the solution and, when the mistake
   is a known one, what went wrong. A perfect round catches a Pokémon.
2. **Keep the history.** Every question as it was asked, every answer, how long it took. The child reviews and retries
   their mistakes; the parent sees progress by skill.
3. **Hold any school subject.** Maths first: the four operations, then the 6th-year primary syllabus below. Spanish
   grammar and English vocabulary follow, to prove it isn't only for maths.
4. **Adapt to the child.** The school year says where to start; from there each skill moves up or down with how it goes,
   and old skills come back for review. A parent can pin or hide topics.
5. **Battles.** Against the clock, one child against the game: choose a Pokémon already caught, and answer to attack and
   to defend. Questions come from the child's own skills and levels. Later, a league with a boss in each region, and
   perhaps one child against another.

## 6th-year maths

- **LCM and GCD:** of two or three numbers; numbers with a given LCM or GCD; `a × b = LCM × GCD`; problems where things
  coincide again (LCM) or are shared into the largest equal parts (GCD); telling which one a problem needs; groups that
  always leave some over.
- **Fractions:** equivalent and simplified; common denominator; comparing and ordering; mixed numbers; the four
  operations and combined ones with brackets; a fraction of an amount, and the total from a part; word problems.
- **Fractions and decimals:** a shaded part as both; decimal fractions; decimal to simplified fraction; denominators of
  10, 100 or 1000; dividing to get the decimal, rounding those that never end; matching, number lines and tables;
  comparing and ordering a mix; true or false on typical mistakes (1/4 = 1,4); problems with measures and prices.

## What it must respect

- **Anyone can sign up**, so it's built for strangers' children: the account is an adult's, a child is a nickname and a
  school year, and deleting either deletes its history.
- **No tricks to keep a child playing:** no streaks to lose, no penalties for stopping, nothing to buy, no ads, no
  third-party trackers.
- **Usable by a six-year-old on a tablet,** and with a keyboard and a screen reader (WCAG 2.2 AA). Time limits can always
  be turned off.
- In Spanish first, with room for other languages.
