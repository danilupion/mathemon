# ADR-0003: Exercises

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The first Mathemon knew one shape, two whole numbers and an operator, and every screen, route and table was built on it.
The browser even sent the questions back with its answers to be corrected. The new one has to hold fractions, word
problems, words to mark in a sentence, and subjects not thought of yet.

## Decision

- **An exercise is a pure function** of its parameters and a seed (`defineExercise`). It gives a prompt, a kind of answer,
  a solution, the wrong answers worth recognizing, and an explanation. It has a permanent id, and a version that goes up
  when its output changes.
- **Kinds of answer are few and shared.** `grading.ts` has one entry per kind: what the app draws, what the child sends,
  the solution, and how it's graded. There are five: a number, a fraction (or mixed number), several numbers, a choice,
  and items to place (an order, pairs, points of a line, gaps of a table); marked words come later. Exercises choose a
  kind and never grade, so a hundred exercises need a handful of inputs.
- **A right value in the wrong form is "almost"**, neither right nor wrong: 6/8 when it had to be simplified. It uses up
  a try, and says what's missing.
- **One try,** or up to three if the family gives a child more, but never at a choice, where the second would be a gift
  ([ADR-0006](0006-correcting-and-levels.md)).
- **Prompts are data** (`content.ts`), drawn by the app: an operation in columns, on one line, text. New content is a new
  kind of block; existing ones never change shape, since the history holds them.
- **The catalogue is code:** subject, topic, skill, level. Each level has a school year and lists its exercises. Years sort
  levels and say where to start; they never lock anything.
- **Known mistakes are part of the exercise.** 47 + 38 = 75 is a forgotten carry: the child is told so, and the parent can
  see that it keeps happening.
- **Numbers are exact fractions**, read as children in Spain write them.
- **Content is in Spanish, in the exercise.** Word problems and grammar don't translate message by message: another
  language would be another set of exercises. The app's own texts do go through `packages/i18n`.

## Options considered

- **Exercises in the database, edited from an admin:** the interesting ones are generators, not texts, and need tests.
  Lists (verbs, sentences) can be data files in the same package.
- **Generating questions with a language model:** can't promise the right answer to a child, and isn't repeatable. It may
  help to write templates, which a person then reviews.

## Consequences

- Adding an exercise is one file and one line in the catalogue; its tests come with the catalogue's.
- A new kind of answer costs an input in the app and a case in the grading, once.
- A new exercise needs a release.
