import type { DB } from '@mathemon/db/generated/db';
import type { PlayedRound } from '@mathemon/domain/level';
import type { Skill } from '@mathemon/domain/skills';
import type {
  MistakeExample,
  ProgressView,
  RepeatedMistake,
  SkillProgressView,
  SkillStateView,
} from '@mathemon/domain/views';
import type { Transaction } from 'kysely';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { blockSchema } from '@mathemon/domain/content';
import { masteredLevels } from '@mathemon/domain/effort';
import { answerSchema, responseSchema, solutionSchema } from '@mathemon/domain/grading';
import { currentLevel, isDueForReview } from '@mathemon/domain/level';
import { sql } from 'kysely';

type Trx = Transaction<DB>;

interface Child {
  id: string;
  school_year: number;
}

export interface FinishedRound extends PlayedRound {
  skill: string;
  finishedAt: Date;
  /** It was of something they'd mastered before, so it gave nothing new. */
  mastered: boolean;
}

/**
 * Every round of practice a child finished, or those of one skill, in the order they ended. A battle, against the clock
 * and with harder questions in between, says nothing of their level.
 */
export const finishedRounds = async (
  trx: Trx,
  child: string,
  skill?: string,
): Promise<FinishedRound[]> =>
  (
    await trx
      .selectFrom('app.rounds as r')
      .innerJoin('app.questions as q', 'q.round_id', 'r.id')
      .leftJoin('app.attempts as a', (join) =>
        join.onRef('a.question_id', '=', 'q.id').on('a.number', '=', 1),
      )
      .leftJoin('app.encounters as e', 'e.round_id', 'r.id')
      .where('r.child_id', '=', child)
      .where('r.kind', '=', 'practice')
      .where('r.finished_at', 'is not', null)
      .$if(skill !== undefined, (query) => query.where('q.skill', '=', skill ?? ''))
      .groupBy(['r.id', 'q.skill', 'q.level', 'e.mastered'])
      .select((eb) => [
        'q.skill',
        'q.level',
        'e.mastered',
        sql<Date>`r.finished_at`.as('finished_at'),
        eb.fn.count<string>('q.id').as('questions'),
        eb.fn.count<string>('q.id').filterWhere('a.verdict', '=', 'correct').as('first_try'),
      ])
      .orderBy('r.finished_at')
      .orderBy('r.id')
      .execute()
  ).map((row) => ({
    skill: row.skill,
    level: row.level,
    questions: Number(row.questions),
    firstTry: Number(row.first_try),
    finishedAt: row.finished_at,
    mastered: row.mastered === true,
  }));

const bySkill = (rounds: readonly FinishedRound[]): ReadonlyMap<string, FinishedRound[]> =>
  Map.groupBy(rounds, ({ skill }) => skill);

/** Where a child is in every skill, and what the family has said of it. */
export const readSkills = async (trx: Trx, child: Child, now: Date): Promise<SkillStateView[]> => {
  const played = bySkill(await finishedRounds(trx, child.id));
  const choices = await trx
    .selectFrom('app.skill_choices')
    .select(['skill', 'choice'])
    .where('child_id', '=', child.id)
    .execute();
  return [...SKILLS.values()].map((skill) => {
    const rounds = played.get(skill.id) ?? [];
    const last = rounds.at(-1);
    return {
      skill: skill.id,
      level: currentLevel(skill, child.school_year, rounds),
      due: last !== undefined && isDueForReview(last.finishedAt, now),
      mastered: masteredLevels({ skill, schoolYear: child.school_year, rounds }),
      choice: choices.find((each) => each.skill === skill.id)?.choice ?? null,
    };
  });
};

/** How many rounds say how it's been going lately. */
const LATEST = 5;

const share = (rounds: readonly FinishedRound[]): number => {
  const sum = (count: (round: FinishedRound) => number): number =>
    rounds.reduce((total, round) => total + count(round), 0);
  return Math.round((100 * sum(({ firstTry }) => firstTry)) / sum(({ questions }) => questions));
};

const progressIn = (
  skill: Skill,
  child: Child,
  rounds: readonly FinishedRound[],
): SkillProgressView[] => {
  const last = rounds.at(-1);
  const before = rounds.slice(-2 * LATEST, -LATEST);
  return last
    ? [
        {
          skill: skill.id,
          level: currentLevel(skill, child.school_year, rounds),
          rounds: rounds.length,
          lastAt: last.finishedAt.toISOString(),
          recent: share(rounds.slice(-LATEST)),
          before: before.length > 0 ? share(before) : null,
        },
      ]
    : [];
};

/** How long a mistake counts as one that keeps coming back, how many times it takes, and how much of it is shown. */
const MISTAKES = { days: 30, times: 2, shown: 6, examples: 3, read: 1000 };

const repeatedMistakes = async (trx: Trx, child: string): Promise<RepeatedMistake[]> => {
  const made = await trx
    .selectFrom('app.attempts as a')
    .innerJoin('app.questions as q', 'q.id', 'a.question_id')
    .innerJoin('app.rounds as r', 'r.id', 'q.round_id')
    .where('a.child_id', '=', child)
    .where('a.mistake', 'is not', null)
    .where('a.answered_at', '>', sql<Date>`now() - make_interval(days => ${MISTAKES.days})`)
    // One still being played may not have been corrected yet, and a child can open this page.
    .where('r.finished_at', 'is not', null)
    .select(['q.skill', 'q.prompt', 'q.response', 'q.solution', 'a.answer', 'a.mistake'])
    .orderBy('a.answered_at', 'desc')
    .limit(MISTAKES.read)
    .execute();
  type Made = (typeof made)[number];
  const example = ({ prompt, response, answer, solution }: Made): MistakeExample => {
    const { mistakes: _, ...shown } = solutionSchema.parse(solution);
    return {
      prompt: blockSchema.array().parse(prompt),
      response: responseSchema.parse(response),
      answer: answerSchema.parse(answer),
      solution: shown,
    };
  };
  return [...Map.groupBy(made, ({ skill, mistake }) => `${skill} ${mistake ?? ''}`).values()]
    .filter((group) => group.length >= MISTAKES.times)
    .toSorted((a, b) => b.length - a.length)
    .slice(0, MISTAKES.shown)
    .flatMap((group) => {
      const [first] = group;
      return first
        ? [
            {
              skill: first.skill,
              mistake: first.mistake ?? '',
              times: group.length,
              examples: group.slice(0, MISTAKES.examples).map(example),
            },
          ]
        : [];
    });
};

/** How a child is doing, for their family: the skills they've practised, latest first. */
export const readProgress = async (trx: Trx, child: Child): Promise<ProgressView> => {
  const played = bySkill(await finishedRounds(trx, child.id));
  return {
    skills: [...SKILLS.values()]
      .flatMap((skill) => progressIn(skill, child, played.get(skill.id) ?? []))
      .toSorted((a, b) => b.lastAt.localeCompare(a.lastAt)),
    mistakes: await repeatedMistakes(trx, child.id),
  };
};
