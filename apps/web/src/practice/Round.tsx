'use client';

import type { AnsweredView, EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { partsText, plainText } from '@mathemon/domain/content';
import { answerParts, solutionParts } from '@mathemon/domain/grading';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button, card, muted, stack, subtitle, unseen } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

import { Keypad } from './AnswerPad';
import { Explanation, Prompt } from './Blocks';
import { Choice } from './Choice';
import { type Draft, emptyBox, emptyDraft, toAnswer } from './draft';
import { Encounter } from './Encounter';
import { inset } from './inset';
import { Parts } from './Parts';
import { Place } from './Place';
import { columnOf } from './prompt';
import { useUnitsFirst } from './units-first';
import { type Boxes, Fields, InPlace } from './Written';

const Progress = ({
  questions,
  current,
}: {
  questions: readonly QuestionView[];
  current: number;
}) => {
  const t = useTranslations('round');
  return (
    <div>
      <p className={unseen}>{t('progress', { position: current + 1, total: questions.length })}</p>
      <div aria-hidden className={css({ display: 'flex', gap: '1.5' })}>
        {questions.map(({ id, solved, closed }, index) => (
          <span
            key={id}
            className={css({
              flex: '1',
              h: '3',
              borderRadius: 'full',
              // Answered, but not corrected yet.
              bg: closed ? (solved === null ? 'edge' : solved ? 'good' : 'retry') : 'line',
              outline: index === current ? '3px solid token(colors.action)' : undefined,
              outlineOffset: '2px',
            })}
          />
        ))}
      </div>
    </div>
  );
};

/** How the last answer went: said as it appears, with what to look at or how it's done. */
const Feedback = ({ question }: { question: QuestionView }) => {
  const t = useTranslations('round');
  const last = question.attempts.at(-1);
  const { solution } = question;
  if (!last) {
    return null;
  }
  const { response } = question;
  // A choice or an order is still on the page as it was left: there's no need to say it again.
  const isWritten = response.kind !== 'choice' && response.kind !== 'place';
  const answer = partsText(answerParts(response, last.answer));
  const heading = (): string => {
    if (question.solved) {
      return t(question.attempts.length === 1 ? 'right' : 'rightSecond');
    }
    if (last.verdict === 'almost') {
      return t(question.closed ? 'almostLast' : 'almost');
    }
    if (!isWritten) {
      return t(question.closed ? 'notSoLast' : 'notSo');
    }
    return t(question.closed ? 'wrongLast' : 'wrong', { answer });
  };
  return (
    <div
      className={cx(
        stack({ gap: 'sm' }),
        css({
          p: '4',
          borderRadius: 'xl',
          bg: question.solved ? 'goodSoft' : 'retrySoft',
          color: question.solved ? 'good' : 'retry',
        }),
      )}
    >
      <p className={subtitle}>{heading()}</p>
      {last.hint && <p>{last.hint}</p>}
      {solution && !question.solved && (
        <div className={css({ color: 'ink' })}>
          <Explanation blocks={solution.explanation} />
          <p className={css({ fontWeight: 'bold', pt: '2' })}>
            {t('solution')} <Parts parts={solutionParts(response, solution)} />
          </p>
        </div>
      )}
    </div>
  );
};

export interface RoundNames {
  skill: string;
  level: string;
  /** The number of the skill's Pokémon. */
  mascot: number | undefined;
  /** The skill's next level, if it has one. */
  nextLevel: number | undefined;
}

/** A round being played: one question at a time, corrected as it goes or at the end, and then what turns up. */
export const Round = ({ round, names }: { round: RoundView; names: RoundNames }) => {
  const t = useTranslations('round');
  const [questions, setQuestions] = useState(round.questions);
  const [encounter, setEncounter] = useState<EncounterView | null>(round.encounter);
  const [index, setIndex] = useState(() => round.questions.findIndex(({ closed }) => !closed));
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  const [box, setBox] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [unitsFirst, setUnitsFirst] = useUnitsFirst();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const first = useRef<HTMLButtonElement & HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const shownAt = useRef(0);

  const question = questions[index];
  const closed = question?.closed ?? false;
  const tries = question?.attempts.length ?? 0;
  // Each question, and each try, starts its time and is ready to be written; a closed one is ready to be left.
  useEffect(() => {
    shownAt.current = performance.now();
    (closed ? next.current : (inputs.current[0] ?? first.current))?.focus();
  }, [index, closed, tries]);

  if (!question) {
    return (
      encounter && (
        <Encounter encounter={encounter} questions={questions} round={round} names={names} />
      )
    );
  }

  const isAtTheEnd = round.correction === 'end';
  const goOn = (now: readonly QuestionView[]): void => {
    setBox(0);
    inputs.current = [];
    setIndex(now.findIndex((each) => !each.closed));
  };

  const { prompt, response } = question;
  const draft = drafts[question.id] ?? emptyDraft(response);
  const write = (change: Partial<Draft>): void =>
    setDrafts({ ...drafts, [question.id]: { ...draft, ...change } });
  const clear = (): void => write(emptyDraft(response));

  const inColumns = columnOf(prompt) !== undefined;
  const rules = {
    decimals: 'decimals' in response && response.decimals,
    // Only what's worked out in columns is written from the units.
    unitsFirst: unitsFirst && inColumns,
  };
  const given = toAnswer(response, draft);
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const empty = emptyBox(response, draft);
    if (empty !== undefined) {
      inputs.current[empty]?.focus();
    }
    if (pending || !given) {
      return;
    }
    setPending(true);
    setError(undefined);
    const answer = await callApi<AnsweredView>('POST', `/questions/${question.id}/attempts`, {
      answer: given,
      durationMs: Math.round(performance.now() - shownAt.current),
    });
    setPending(false);
    if (!answer.ok) {
      setError(answer.error);
      return;
    }
    const { question: answered, encounter: met, corrected } = answer.body;
    const now = corrected ?? questions.map((each) => (each.id === answered.id ? answered : each));
    setQuestions(now);
    setEncounter(met);
    // Nobody is told how it went until the end, so there's nothing to stop for.
    if (isAtTheEnd) {
      goOn(now);
      return;
    }
    // An order can be put right from where it is; what's written is written again.
    if (!answered.closed && response.kind !== 'place') {
      clear();
    }
  };
  const type = (at: number, value: string): void =>
    write({ texts: draft.texts.map((each, index_) => (index_ === at ? value : each)) });
  const boxes: Boxes = {
    texts: draft.texts,
    rules,
    onType: type,
    onFocus: setBox,
    hold: (at, element) => {
      inputs.current[at] = element;
    },
  };
  const last = question.attempts.at(-1);
  // What's drawn in columns or on a line has no text of its own to be read.
  const isDrawn = prompt.at(-1)?.type === 'operation';
  const label = isDrawn ? `${plainText(prompt)}. ${t('answer')}` : t('answer');

  const writtenInPlace = (): ReactNode => {
    if (response.kind !== 'number' && response.kind !== 'fraction') {
      return undefined;
    }
    if (!closed) {
      return <InPlace response={response} boxes={boxes} label={label} />;
    }
    return (
      <span className={cx(inColumns && inset, css({ color: question.solved ? 'good' : 'retry' }))}>
        {isDrawn && <span className={unseen}>{plainText(prompt)} = </span>}
        {last && <Parts parts={answerParts(response, last.answer)} />}
      </span>
    );
  };
  const below = (): ReactNode => {
    switch (response.kind) {
      case 'number':
      case 'fraction':
        return null;
      case 'numbers':
        return closed && last ? (
          <p
            className={css({
              textAlign: 'center',
              fontSize: '2xl',
              fontWeight: 'semibold',
              color: question.solved ? 'good' : 'retry',
            })}
          >
            <Parts parts={answerParts(response, last.answer)} />
          </p>
        ) : (
          <Fields response={response} boxes={boxes} label={label} />
        );
      case 'choice': {
        const chosen = last?.answer.kind === 'choice' ? last.answer.option : draft.option;
        const right = question.solution?.kind === 'choice' ? question.solution.option : undefined;
        return (
          <Choice
            options={response.options}
            chosen={chosen}
            onChoose={(option) => write({ option })}
            label={label}
            first={first}
            right={right}
          />
        );
      }
      case 'place': {
        const placed = closed && last?.answer.kind === 'place' ? last.answer.items : draft.items;
        return (
          <Place
            response={response}
            placed={placed}
            onPlace={(items) => write({ items })}
            label={label}
            first={first}
            isOver={closed}
          />
        );
      }
    }
  };

  return (
    <div className={stack()}>
      <div
        className={css({
          display: 'flex',
          justifyContent: 'space-between',
          gap: '4',
          alignItems: 'center',
        })}
      >
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
          {names.mascot !== undefined && (
            <PokemonImage
              species={names.mascot}
              alt=""
              className={css({ flexShrink: '0', w: { base: '12', md: '16' } })}
            />
          )}
          <h1 className={css({ fontWeight: 'bold', lineHeight: '1.3' })}>
            {names.skill} <span className={muted}>· {names.level}</span>
          </h1>
        </div>
        <Link
          href={`/jugar/${round.childId}`}
          className={cx(button({ look: 'quiet' }), css({ flexShrink: '0' }))}
        >
          {t('leave')}
        </Link>
      </div>
      <Progress questions={questions} current={index} />
      <form
        onSubmit={submit}
        className={cx(
          card,
          css({
            display: 'grid',
            gap: '6',
            md: { gridTemplateColumns: '1fr 18rem', alignItems: 'start' },
          }),
        )}
      >
        <div className={stack()}>
          <div
            className={css({
              display: 'flex',
              justifyContent: 'center',
              py: '4',
              // Focus is drawn around what's inside.
              px: '1',
              overflowX: 'auto',
            })}
          >
            <Prompt blocks={prompt} answer={writtenInPlace()} />
          </div>
          {below()}
          <div aria-live="polite">
            <Feedback question={question} />
          </div>
          <ErrorNotice error={error} />
        </div>
        {closed ? (
          <button
            ref={next}
            type="button"
            className={button({ size: 'lg' })}
            onClick={() => goOn(questions)}
          >
            {encounter ? t('reveal') : t('next')}
          </button>
        ) : (
          <div className={stack()}>
            {draft.texts.length > 0 && (
              <Keypad
                text={draft.texts[box] ?? ''}
                onType={(value) => type(box, value)}
                rules={rules}
              />
            )}
            {/* Not `disabled`, which would also stop Enter from going on to the next box. */}
            <SubmitButton className={button({ size: 'lg' })} aria-disabled={!given || pending}>
              {isAtTheEnd
                ? t(questions.filter((each) => !each.closed).length === 1 ? 'handIn' : 'next')
                : t('check')}
            </SubmitButton>
            {isAtTheEnd && (
              <p className={cx(muted, css({ fontSize: 'sm', textAlign: 'center' }))}>
                {t('atTheEnd')}
              </p>
            )}
            {inColumns && (
              <label
                className={css({ display: 'flex', gap: '3', alignItems: 'center', minH: '12' })}
              >
                <input
                  type="checkbox"
                  checked={unitsFirst}
                  onChange={({ target }) => {
                    clear();
                    setUnitsFirst(target.checked);
                  }}
                  className={css({ boxSize: '6', flexShrink: '0', accentColor: 'action' })}
                />
                {t('unitsFirst')}
              </label>
            )}
          </div>
        )}
      </form>
    </div>
  );
};
