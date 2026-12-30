import type { DB } from '@mathemon/db/generated/db';
import type { Answer } from '@mathemon/domain/grading';
import type { Skill } from '@mathemon/domain/skills';
import type {
  BattlesView,
  BattleView,
  FighterView,
  OpenedView,
  TurnView,
} from '@mathemon/domain/views';

import { battleAfter, levelFor, type Move, secondsFor } from '@mathemon/domain/battle';
import { SKILLS } from '@mathemon/domain/catalogue/index';
import { blockSchema, plainText } from '@mathemon/domain/content';
import { effortOf } from '@mathemon/domain/effort';
import { answerSchema } from '@mathemon/domain/grading';
import { currentLevel } from '@mathemon/domain/level';
import { meetRival } from '@mathemon/domain/pokemon/encounter';
import { attacksOf } from '@mathemon/domain/pokemon/moves';
import { speciesOf } from '@mathemon/domain/pokemon/species';
import { askOne } from '@mathemon/domain/round';
import { sql, type Transaction } from 'kysely';
import { randomUUID } from 'node:crypto';

import { caughtBy, openedBy } from '../children/pokemon.js';
import { finishedRounds } from '../progress/store.js';
import { Refusal } from '../refusal.js';
import { answerQuestion, type Owner, questionRow, questionView } from '../rounds/store.js';
import { ballsOf } from './balls.js';
import { type Asked, readAsked, turnsOf } from './turns.js';

type Trx = Transaction<DB>;

const speciesOrThrow = (number: number) => {
  const species = speciesOf(number);
  if (!species) {
    throw new Error(`No species ${number}`);
  }
  return species;
};

/** A battle as it's kept, and where its turns have led. */
const load = async (trx: Trx, id: string) => {
  const battle = await trx
    .selectFrom('app.battles as b')
    .innerJoin('app.rounds as r', 'r.id', 'b.round_id')
    .select([
      'b.round_id as id',
      'b.family_id',
      'b.child_id',
      'b.skill',
      'b.level',
      'b.fighter',
      'b.rival',
      'r.finished_at',
    ])
    .where('b.round_id', '=', id)
    .executeTakeFirst();
  if (!battle) {
    throw new Refusal('notFound');
  }
  const asked = await readAsked(trx, [id]);
  const isOver = battle.finished_at !== null;
  const last = asked.at(-1);
  return {
    ...battle,
    isOver,
    asked,
    state: battleAfter(turnsOf(asked)),
    /** The question that can still be answered. */
    waiting: !isOver && last?.outcome === undefined ? last : undefined,
  };
};
type Battle = Awaited<ReturnType<typeof load>>;

/** The same, once nobody else is changing it. */
const loadToChange = async (trx: Trx, id: string): Promise<Battle> => {
  await trx.selectFrom('app.rounds').select('id').where('id', '=', id).forUpdate().execute();
  return load(trx, id);
};

/** So that a child's balls and battles are counted one change at a time. */
const lockChild = async (trx: Trx, child: string): Promise<void> => {
  await trx.selectFrom('app.children').select('id').where('id', '=', child).forUpdate().execute();
};

const fighterView = (number: number, lives: number): FighterView => {
  const species = speciesOrThrow(number);
  return { species: number, name: species.name, lives, attack: attacksOf(species).attack };
};

const askedView = (asked: Asked) =>
  questionView(
    asked,
    asked.verdict === null
      ? []
      : [
          {
            answer: answerSchema.parse(asked.answer),
            verdict: asked.verdict,
            mistake: asked.mistake,
          },
        ],
    1,
    asked.outcome !== undefined,
  );

const turnViews = (asked: readonly Asked[]): TurnView[] =>
  asked.flatMap((each) =>
    each.outcome ? [{ move: each.move, outcome: each.outcome, question: askedView(each) }] : [],
  );

const endOf = async (trx: Trx, battle: Battle, turns: readonly TurnView[]) => {
  const met = await trx
    .selectFrom('app.encounters')
    .select('caught')
    .where('round_id', '=', battle.id)
    .executeTakeFirst();
  return {
    won: battle.state.winner === 'child',
    rival: met ? (met.caught ? 'caught' : 'gone') : 'waiting',
    isNew: !(await caughtBy(trx, battle.child_id)).has(battle.rival),
    turns,
  } as const;
};

/** A battle as the child may see it: the solution of the question they're answering isn't there. */
export const readBattle = async (trx: Trx, id: string): Promise<BattleView> => {
  const battle = await load(trx, id);
  const { state, waiting, isOver } = battle;
  const turns = turnViews(battle.asked);
  return {
    id: battle.id,
    childId: battle.child_id,
    skill: battle.skill,
    level: battle.level,
    child: {
      ...fighterView(battle.fighter, state.child),
      strong: attacksOf(speciesOrThrow(battle.fighter)).strong,
    },
    rival: fighterView(battle.rival, state.rival),
    moves: isOver || waiting ? [] : state.moves,
    question: waiting
      ? {
          ...askedView(waiting),
          move: waiting.move,
          clock:
            waiting.seconds === null
              ? null
              : {
                  totalMs: waiting.seconds * 1000,
                  leftMs: Math.max(0, waiting.seconds * 1000 - waiting.elapsedMs),
                },
        }
      : null,
    last: turns.at(-1) ?? null,
    end: isOver ? await endOf(trx, battle, turns) : null,
    balls: await ballsOf(trx, battle.child_id),
  };
};

const openBattle = async (trx: Trx, child: string): Promise<string | null> =>
  (
    await trx
      .selectFrom('app.battles as b')
      .innerJoin('app.rounds as r', 'r.id', 'b.round_id')
      .select('r.id')
      .where('r.child_id', '=', child)
      .where('r.finished_at', 'is', null)
      .executeTakeFirst()
  )?.id ?? null;

export const readBattles = async (trx: Trx, child: string): Promise<BattlesView> => ({
  balls: await ballsOf(trx, child),
  current: await openBattle(trx, child),
});

/** Starts a battle about a skill, at the child's own level of it. A wild one turns up. */
export const startBattle = async (
  trx: Trx,
  { school_year, ...owner }: Owner & { school_year: number },
  skill: Skill,
  fighter: number,
): Promise<string> => {
  await lockChild(trx, owner.child_id);
  if ((await openBattle(trx, owner.child_id)) !== null) {
    throw new Refusal('conflict');
  }
  const caught = await caughtBy(trx, owner.child_id);
  if (!caught.has(fighter)) {
    throw new Refusal('invalid');
  }
  const rounds = await finishedRounds(trx, owner.child_id, skill.id);
  const level = currentLevel(skill, school_year, rounds);
  const effort = effortOf({ skill, level, schoolYear: school_year, rounds });
  const { id } = await trx
    .insertInto('app.rounds')
    .values({ ...owner, kind: 'quest', correction: 'each', tries: 1 })
    .returning('id')
    .executeTakeFirstOrThrow();
  await trx
    .insertInto('app.battles')
    .values({
      ...owner,
      round_id: id,
      skill: skill.id,
      level,
      fighter,
      rival: meetRival({ skill, effort, caught, seed: randomUUID() }).number,
    })
    .execute();
  return id;
};

/** Asks the question of the child's next move. Its time starts now. */
export const takeTurn = async (trx: Trx, id: string, move: Move): Promise<void> => {
  const battle = await loadToChange(trx, id);
  if (battle.isOver || battle.waiting || !battle.state.moves.includes(move)) {
    throw new Refusal('conflict');
  }
  const skill = SKILLS.get(battle.skill);
  if (!skill) {
    throw new Refusal('notFound');
  }
  const { battle_clock } = await trx
    .selectFrom('app.children')
    .select('battle_clock')
    .where('id', '=', battle.child_id)
    .executeTakeFirstOrThrow();
  const level = levelFor(move, skill, battle.level);
  const asked = new Set(
    battle.asked.map(({ prompt }) => plainText(blockSchema.array().parse(prompt))),
  );
  const question = askOne({
    skill,
    level,
    seed: randomUUID(),
    isAsked: ({ prompt }) => asked.has(plainText(prompt)),
  });
  await trx
    .insertInto('app.questions')
    .values({
      ...questionRow(battle, id, { position: battle.asked.length + 1, skill, level }, question),
      move,
      seconds: battle_clock ? secondsFor(skill, level) : null,
    })
    .execute();
};

const meet = async (trx: Trx, battle: Battle, caught: boolean): Promise<void> => {
  const { family_id, child_id, id, rival } = battle;
  await trx
    .insertInto('app.encounters')
    .values({ family_id, child_id, round_id: id, species: rival, caught })
    .execute();
};

/** Ends a battle. The wild one leaves, unless it was beaten and there's a ball to throw at it. */
const finish = async (trx: Trx, battle: Battle): Promise<void> => {
  await trx
    .updateTable('app.rounds')
    .set({ finished_at: sql<Date>`now()` })
    .where('id', '=', battle.id)
    .execute();
  const { balls } = await ballsOf(trx, battle.child_id);
  if (battle.state.winner !== 'child' || balls === 0) {
    await meet(trx, battle, false);
  }
};

/** Ends the battle if its last turn, answered or not, has decided it. */
export const settle = async (trx: Trx, id: string): Promise<void> => {
  const battle = await loadToChange(trx, id);
  if (!battle.isOver && battle.state.winner !== undefined) {
    await finish(trx, battle);
  }
};

/** Keeps the answer to the question that was asked last. One that comes late is kept too, though it doesn't count. */
export const answerTurn = async (
  trx: Trx,
  id: string,
  { question, answer, durationMs }: { question: string; answer: Answer; durationMs: number },
): Promise<void> => {
  const battle = await loadToChange(trx, id);
  const last = battle.asked.at(-1);
  if (battle.isOver || last?.id !== question || last.verdict !== null) {
    throw new Refusal('conflict');
  }
  await answerQuestion(trx, 'quest', question, { answer, durationMs });
  await settle(trx, id);
};

/** Leaves a battle for good, which is losing it. */
export const flee = async (trx: Trx, id: string): Promise<void> => {
  const battle = await loadToChange(trx, id);
  if (battle.isOver) {
    throw new Refusal('conflict');
  }
  await finish(trx, battle);
};

/** Throws a ball at the one that was beaten, which always catches it, or lets it go and keeps the ball. */
export const useBall = async (
  trx: Trx,
  id: string,
  isThrown: boolean,
): Promise<{ opened?: OpenedView }> => {
  const { child_id } = await load(trx, id);
  await lockChild(trx, child_id);
  const battle = await loadToChange(trx, id);
  const { won, rival } = await endOf(trx, battle, []);
  const { balls } = await ballsOf(trx, child_id);
  if (!battle.isOver || !won || rival !== 'waiting' || (isThrown && balls === 0)) {
    throw new Refusal('conflict');
  }
  const caught = await caughtBy(trx, child_id);
  await meet(trx, battle, isThrown);
  return isThrown ? openedBy(caught, battle.rival) : {};
};
