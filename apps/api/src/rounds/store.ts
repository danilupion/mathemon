import type { DB } from '@mathemon/db/generated/db';
import type { AskedQuestion } from '@mathemon/domain/exercise';
import type { Skill } from '@mathemon/domain/skills';
import type { EncounterView, HistoryPage, QuestionView, RoundView } from '@mathemon/domain/views';
import type { Transaction } from 'kysely';

import { ENOUGH_FOR_A_PART } from '@mathemon/domain/balls';
import { battleAfter } from '@mathemon/domain/battle';
import { blockSchema } from '@mathemon/domain/content';
import {
  type Answer,
  answerSchema,
  fits,
  grade,
  hintFor,
  responseSchema,
  type Solution,
  solutionSchema,
  type Verdict,
} from '@mathemon/domain/grading';
import { currentLevel } from '@mathemon/domain/level';
import { effortOf, meetPokemon } from '@mathemon/domain/pokemon/encounter';
import { speciesOf } from '@mathemon/domain/pokemon/species';
import {
  type Correction,
  createRound,
  questionState,
  ROUND_SIZE,
  triesFor,
  triesOfRound,
} from '@mathemon/domain/round';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

import { ballsOf } from '../battles/balls.js';
import { readTurns } from '../battles/turns.js';
import { caughtBy, openedBy } from '../children/pokemon.js';
import { finishedRounds } from '../progress/store.js';
import { Refusal } from '../refusal.js';

type Trx = Transaction<DB>;

/** Whose round it is, as every row of it says. */
export interface Owner {
  family_id: string;
  child_id: string;
}

const hintOf = (solution: Solution, mistake: string | null): { hint?: string } => {
  const hint = mistake === null ? undefined : hintFor(solution, mistake);
  return hint === undefined ? {} : { hint };
};

export interface Attempt {
  answer: Answer;
  verdict: Verdict;
  mistake: string | null;
}

/**
 * A question as the child may see it: the solution comes out only once it's closed, which it also is, without an
 * answer, when its time ran out.
 */
export const questionView = (
  row: { id: string; position: number; prompt: unknown; response: unknown; solution: unknown },
  attempts: readonly Attempt[],
  tries: number,
  isOver = false,
): QuestionView => {
  const solution = solutionSchema.parse(row.solution);
  const { mistakes: _, ...shown } = solution;
  const response = responseSchema.parse(row.response);
  const { solved, closed } = questionState(
    attempts.map(({ verdict }) => verdict),
    triesFor(response, tries),
  );
  const isClosed = closed || isOver;
  return {
    id: row.id,
    position: row.position,
    prompt: blockSchema.array().parse(row.prompt),
    response,
    attempts: attempts.map(({ answer, verdict, mistake }) => ({
      answer,
      verdict,
      ...hintOf(solution, mistake),
    })),
    solved,
    closed: isClosed,
    ...(isClosed ? { solution: shown } : {}),
  };
};

/** A question as it's kept: whole, with where it came from. */
export const questionRow = (
  { family_id, child_id }: Owner,
  round_id: string,
  { position, skill, level }: { position: number; skill: Skill; level: number },
  question: AskedQuestion,
) => ({
  family_id,
  child_id,
  round_id,
  position,
  skill: skill.id,
  level,
  exercise: question.exercise,
  exercise_version: question.version,
  seed: question.seed,
  prompt: JSON.stringify(question.prompt),
  response: JSON.stringify(question.response),
  solution: JSON.stringify(question.solution),
});

/** Starts a practice round: every question is made and kept now, before any is answered. */
export const startRound = async (
  trx: Trx,
  owner: Owner,
  skill: Skill,
  level: number,
  settings: { correction: Correction; tries: number },
): Promise<string> => {
  const { id } = await trx
    .insertInto('app.rounds')
    .values({
      ...owner,
      kind: 'practice',
      correction: settings.correction,
      tries: triesOfRound(settings),
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const questions = createRound({ skill, level, size: ROUND_SIZE, seed: randomUUID() });
  await trx
    .insertInto('app.questions')
    .values(
      questions.map((question, index) =>
        questionRow(owner, id, { position: index + 1, skill, level }, question),
      ),
    )
    .execute();
  return id;
};

/** With its name, so the app needn't carry all thousand of them to say one. */
const encounterView = (species: number, caught: boolean): EncounterView => ({
  species,
  name: speciesOf(species)?.name ?? '',
  caught,
});

const encounterOf = async (trx: Trx, round: string): Promise<EncounterView | null> => {
  const met = await trx
    .selectFrom('app.encounters')
    .select(['species', 'caught'])
    .where('round_id', '=', round)
    .executeTakeFirst();
  return met ? encounterView(met.species, met.caught) : null;
};

/** A round as it is, with what may not be told yet: what leaves the API goes through `forPlayer`. */
export const readRound = async (trx: Trx, id: string): Promise<RoundView> => {
  const round = await trx
    .selectFrom('app.rounds')
    .select(['id', 'child_id', 'correction', 'tries', 'started_at', 'finished_at'])
    .where('id', '=', id)
    .where('kind', '=', 'practice')
    .executeTakeFirst();
  const questions = await trx
    .selectFrom('app.questions')
    .select(['id', 'position', 'skill', 'level', 'prompt', 'response', 'solution'])
    .where('round_id', '=', id)
    .orderBy('position')
    .execute();
  const [first] = questions;
  if (!round || !first) {
    throw new Refusal('notFound');
  }
  const attempts = await trx
    .selectFrom('app.attempts')
    .select(['question_id', 'answer', 'verdict', 'mistake'])
    .where(
      'question_id',
      'in',
      questions.map((question) => question.id),
    )
    .orderBy('number')
    .execute();
  return {
    id: round.id,
    childId: round.child_id,
    skill: first.skill,
    level: first.level,
    correction: round.correction,
    tries: round.tries,
    startedAt: round.started_at.toISOString(),
    finishedAt: round.finished_at?.toISOString() ?? null,
    questions: questions.map((question) =>
      questionView(
        question,
        attempts
          .filter(({ question_id }) => question_id === question.id)
          .map((attempt) => ({ ...attempt, answer: answerSchema.parse(attempt.answer) })),
        round.tries,
      ),
    ),
    encounter: await encounterOf(trx, id),
  };
};

/**
 * A round as the browser may see it. If it's corrected at the end, until then a question that was answered says so, and
 * nothing about how it went.
 */
export const forPlayer = (round: RoundView): RoundView =>
  round.correction === 'each' || round.finishedAt !== null
    ? round
    : {
        ...round,
        questions: round.questions.map(({ id, position, prompt, response, closed }) => ({
          id,
          position,
          prompt,
          response,
          attempts: [],
          solved: closed ? null : false,
          closed,
        })),
      };

/** Keeps an answer, graded, and returns its question's round, which has to be of that kind. */
export const answerQuestion = async (
  trx: Trx,
  kind: 'practice' | 'quest',
  questionId: string,
  { answer, durationMs }: { answer: Answer; durationMs: number },
): Promise<string> => {
  const question = await trx
    .selectFrom('app.questions as q')
    .innerJoin('app.rounds as r', 'r.id', 'q.round_id')
    .select(['q.family_id', 'q.child_id', 'q.round_id', 'q.response', 'q.solution', 'r.tries'])
    .where('q.id', '=', questionId)
    .where('r.kind', '=', kind)
    .executeTakeFirst();
  if (!question) {
    throw new Refusal('notFound');
  }
  const response = responseSchema.parse(question.response);
  if (!fits(response, answer)) {
    throw new Refusal('invalid');
  }
  const { verdict, mistake } = grade(solutionSchema.parse(question.solution), answer);
  // The database counts the tries, one at a time for each round.
  const { number } = await trx
    .insertInto('app.attempts')
    .values({
      family_id: question.family_id,
      child_id: question.child_id,
      question_id: questionId,
      answer: JSON.stringify(answer),
      verdict,
      mistake: mistake?.id ?? null,
      duration_ms: durationMs,
    })
    .returning('number')
    .executeTakeFirstOrThrow();
  if (number > triesFor(response, question.tries)) {
    throw new Refusal('conflict');
  }
  return question.round_id;
};

/** How many rounds a child got all right at a round's level of its skill, or at a higher one. */
const perfectRounds = async (
  trx: Trx,
  child: string,
  { skill, level }: Pick<RoundView, 'skill' | 'level'>,
): Promise<number> => {
  const { rounds } = await trx
    .selectFrom('app.encounters as e')
    .innerJoin('app.questions as q', 'q.round_id', 'e.round_id')
    .innerJoin('app.rounds as r', 'r.id', 'e.round_id')
    .select((eb) => eb.fn.count<string>('e.round_id').distinct().as('rounds'))
    .where('e.child_id', '=', child)
    .where('r.kind', '=', 'practice')
    .where('e.caught', '=', true)
    .where('q.skill', '=', skill)
    .where('q.level', '>=', level)
    .executeTakeFirstOrThrow();
  return Number(rounds);
};

/** Ends a round whose questions are all closed: a Pokémon turns up, caught if every one was solved. */
export const finishRound = async (
  trx: Trx,
  round: RoundView,
  owner: Owner & { school_year: number },
  skill: Skill,
): Promise<EncounterView> => {
  const firstTry = round.questions.filter(
    ({ solved, attempts }) => solved === true && attempts.length === 1,
  ).length;
  const played = await finishedRounds(trx, owner.child_id, skill.id);
  await trx
    .updateTable('app.rounds')
    .set({ finished_at: sql<Date>`now()` })
    .where('id', '=', round.id)
    .execute();
  const caught = await caughtBy(trx, owner.child_id);
  const own = currentLevel(skill, owner.school_year, played);
  const reached = currentLevel(skill, owner.school_year, [
    ...played,
    {
      level: round.level,
      questions: round.questions.length,
      firstTry,
    },
  ]);
  const { number: species } = meetPokemon({
    skill,
    effort: effortOf({
      skill,
      level: round.level,
      own,
      schoolYear: owner.school_year,
      perfect: await perfectRounds(trx, owner.child_id, round),
    }),
    caught,
    seed: randomUUID(),
  });
  // More tries are there to learn: what catches it is getting everything right at first.
  const isCaught = firstTry === round.questions.length;
  await trx
    .insertInto('app.encounters')
    .values({
      family_id: owner.family_id,
      child_id: owner.child_id,
      round_id: round.id,
      species,
      caught: isCaught,
    })
    .execute();
  return {
    ...encounterView(species, isCaught),
    ...(isCaught ? openedBy(caught, species) : {}),
    ...(reached > own ? { levelUp: reached } : {}),
    balls: { ...(await ballsOf(trx, owner.child_id)), earned: firstTry >= ENOUGH_FOR_A_PART },
  };
};

const PAGE = 20;

/** The rounds and battles a child answered something in, newest first; ids are in the order rounds started. */
export const readHistory = async (
  trx: Trx,
  child: string,
  before: string | undefined,
): Promise<HistoryPage> => {
  const rows = await trx
    .selectFrom('app.rounds as r')
    .innerJoin('app.questions as q', 'q.round_id', 'r.id')
    .leftJoin('app.attempts as a', 'a.question_id', 'q.id')
    .leftJoin('app.encounters as e', 'e.round_id', 'r.id')
    .leftJoin('app.battles as b', 'b.round_id', 'r.id')
    .where('r.child_id', '=', child)
    .$if(before !== undefined, (query) => query.where('r.id', '<', before as string))
    .groupBy(['r.id', 'e.id', 'b.round_id'])
    .having((eb) => eb(eb.fn.count('a.id'), '>', '0'))
    .select((eb) => [
      'r.id',
      'r.started_at',
      'r.finished_at',
      'r.kind',
      'e.species',
      'e.caught',
      eb.fn.min('q.skill').as('skill'),
      // A battle's own, since its strong attack asks at the next one.
      eb.fn.coalesce('b.level', eb.fn.min('q.level')).as('level'),
      eb.fn.count<string>('q.id').distinct().as('questions'),
      eb.fn.count<string>('q.id').distinct().filterWhere('a.verdict', '=', 'correct').as('solved'),
      eb.fn
        .count<string>('q.id')
        .distinct()
        .filterWhere('a.verdict', '=', 'correct')
        .filterWhere('a.number', '=', 1)
        .as('first_try'),
    ])
    .orderBy('r.id', 'desc')
    .limit(PAGE + 1)
    .execute();
  const page = rows.slice(0, PAGE);
  const turns = await readTurns(
    trx,
    page.filter(({ kind }) => kind === 'quest').map(({ id }) => id),
  );
  return {
    rounds: page.map((row) => ({
      id: row.id,
      skill: row.skill,
      level: row.level,
      startedAt: row.started_at.toISOString(),
      finishedAt: row.finished_at?.toISOString() ?? null,
      questions: Number(row.questions),
      // One that isn't over may not have been corrected.
      solved: row.finished_at === null ? 0 : Number(row.solved),
      firstTry: row.finished_at === null ? 0 : Number(row.first_try),
      encounter:
        row.species === null || row.caught === null ? null : encounterView(row.species, row.caught),
      battle:
        row.kind === 'quest'
          ? { won: battleAfter(turns.get(row.id) ?? []).winner === 'child' }
          : null,
    })),
    next: rows.length > PAGE ? (page.at(-1)?.id ?? null) : null,
  };
};
