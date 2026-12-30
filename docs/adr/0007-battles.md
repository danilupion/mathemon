# ADR-0007: Battles and Poké Balls

- **Status:** Accepted
- **Date:** 2026-12-29, changed 2026-12-30: what a part of a Poké Ball takes, and that it's kept

## Context

The first Mathemon had a battle that was never finished: always Pikachu, one-digit sums, ten seconds for each. A battle
should use what the child is learning, be worth playing next to a round, and not become the quick way to catch
everything: only a round with every answer right did that until now.

## Decision

- **One battle at a time, against the game.** The child chooses one of their Pokémon and what to fight with, a skill at
  the level they're at. A wild one appears, and they take turns: an attack hits if the answer is right, and a defence
  dodges if it is. One answer per question.
- **Three hearts against five.** The one that attacks first and has the choice of attack has fewer. In a simulation, a
  child who gets seven in ten right wins three battles in four; with nine in ten, nearly all. It takes about nine
  questions.
- **A strong attack, once per battle,** asks a question of the next level and takes two hearts.
- **A generous clock for each question,** which depends on the skill and the level (`Skill.seconds`). Late is as good
  as wrong, though the answer is kept. The family can stop the clock for each child. The database's time decides, with
  two seconds' grace for what's on its way; the page only shows it.
- **Catching takes a Poké Ball, made of three parts:** the red half, the white half and the button. A round of practice
  with five or more right first time gives one, unless it's of something they've mastered
  ([ADR-0005](0005-pokemon.md)). It takes eight when the answer is picked among two or three, since tapping anything gets
  five right more often than not. Balls don't run out of date and there's no limit. One that's thrown
  always catches, so a battle that's won is a choice: throw it, or keep it for another. Losing costs nothing.
- **A round with everything right still catches without a ball,** and it's the only way to evolutions and legendary
  ones. Battles are against the first of each family, in the regions open to the child.
- **A battle is a round of another kind** (`quest`), with a row in `app.battles` for who fought. Its questions say what
  they were for (`move`) and how long they had (`seconds`). Hearts, whose turn it is and who won get worked out from that
  and stored nowhere, like levels ([ADR-0006](0006-correcting-and-levels.md)).
- **Battles don't move levels:** hurrying and strong attacks would say the child knows less than they do. They're in the
  history, and what goes wrong in them counts among the mistakes that keep coming back.
- **Plain requests, no WebSocket yet.** Nothing happens in a battle that the child's page doesn't start, except the time
  running out, and the page knows when to ask about that. A WebSocket comes when two children play each other.

## Options considered

- **A route of several battles with a boss at its end,** as first planned: a long way to lose for one's first battle.
  It fits better later, as each region's league.
- **Catching every one that's beaten:** a battle takes as long as a round and forgives mistakes, so nobody would play
  rounds, and Kanto would be over in weeks.
- **One catch in three by luck, or a limit per day:** the same pace, with no way for a child to see why. A ball that
  gets put together says it by itself.
- **Going back to the start after losing:** there's nothing to go back to in a single battle. It's for the league.
- **Storing hearts:** quicker to read, but they could disagree with the answers they come from.
- **Working out the parts of a ball from the answers,** as first built: a new rule for them would have taken back what
  the old one gave. Each round keeps whether it gave one (`part`).

## Consequences

- Rounds from before this count too: whoever had been practising starts with some balls.
- Changing how many hearts there are would change how old battles ended. They'd need to be kept with each battle first.
- Leaving a question half way with the clock running loses that turn. Without a clock, it waits.
- A new skill needs its times.
