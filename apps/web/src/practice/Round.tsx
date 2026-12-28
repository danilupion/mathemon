'use client';

import type { AnsweredView, EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { plainText } from '@mathemon/domain/content';
import { formatNumber, parseNumber } from '@mathemon/domain/numbers';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button, card, muted, stack, subtitle, unseen } from '@/ui/styles';

import { AnswerInput, Keypad } from './AnswerPad';
import { Explanation, Prompt } from './Blocks';
import { Encounter } from './Encounter';
import { inset } from './inset';
import { useUnitsFirst } from './units-first';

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
              bg: closed ? (solved ? 'good' : 'retry') : 'line',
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
  const answer = last.answer.text;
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
      <p className={subtitle}>
        {question.solved
          ? t(question.attempts.length === 1 ? 'right' : 'rightSecond')
          : t(question.closed ? 'wrongLast' : 'wrong', { answer })}
      </p>
      {last.hint && <p>{last.hint}</p>}
      {solution && !question.solved && (
        <div className={css({ color: 'ink' })}>
          <Explanation blocks={solution.explanation} />
          <p className={css({ fontWeight: 'bold', pt: '2' })}>
            {t('solution', { answer: formatNumber(solution.value) })}
          </p>
        </div>
      )}
    </div>
  );
};

export interface RoundNames {
  skill: string;
  level: string;
  /** The skill's next level, if it has one. */
  nextLevel: number | undefined;
}

/** A round being played: one question at a time, two tries each, and then what turns up. */
export const Round = ({ round, names }: { round: RoundView; names: RoundNames }) => {
  const t = useTranslations('round');
  const [questions, setQuestions] = useState(round.questions);
  const [encounter, setEncounter] = useState<EncounterView | null>(round.encounter);
  const [index, setIndex] = useState(() => round.questions.findIndex(({ closed }) => !closed));
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [unitsFirst, setUnitsFirst] = useUnitsFirst();
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const shownAt = useRef(0);

  const question = questions[index];
  const closed = question?.closed ?? false;
  const tries = question?.attempts.length ?? 0;
  // Each question, and each try, starts its time and is ready to be written; a closed one is ready to be left.
  useEffect(() => {
    shownAt.current = performance.now();
    (closed ? next : input).current?.focus();
  }, [index, closed, tries]);

  if (!question) {
    return (
      encounter && (
        <Encounter encounter={encounter} questions={questions} round={round} names={names} />
      )
    );
  }

  const rules = { decimals: question.response.decimals, unitsFirst };
  const ready = parseNumber(text) !== undefined;
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (pending || !ready) {
      return;
    }
    setPending(true);
    setError(undefined);
    const answer = await callApi<AnsweredView>('POST', `/questions/${question.id}/attempts`, {
      answer: { kind: 'number', text },
      durationMs: Math.round(performance.now() - shownAt.current),
    });
    setPending(false);
    if (!answer.ok) {
      setError(answer.error);
      return;
    }
    const { question: answered, encounter: met } = answer.body;
    setQuestions(questions.map((each) => (each.id === answered.id ? answered : each)));
    setEncounter(met);
    if (!answered.closed) {
      setText('');
    }
  };
  const advance = (): void => {
    setText('');
    setIndex(questions.findIndex((each) => !each.closed));
  };
  const typing = { text, onType: setText, rules };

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
        <h1 className={css({ fontWeight: 'bold' })}>
          {names.skill} <span className={muted}>· {names.level}</span>
        </h1>
        <Link href={`/jugar/${round.childId}`} className={button({ look: 'quiet' })}>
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
              overflowX: 'auto',
            })}
          >
            <Prompt
              blocks={question.prompt}
              answer={
                closed ? (
                  <span className={cx(inset, css({ color: question.solved ? 'good' : 'retry' }))}>
                    <span className={unseen}>{plainText(question.prompt)} = </span>
                    {text || question.attempts.at(-1)?.answer.text}
                  </span>
                ) : (
                  <AnswerInput
                    ref={input}
                    label={`${plainText(question.prompt)}. ${t('answer')}`}
                    {...typing}
                  />
                )
              }
            />
          </div>
          <div aria-live="polite">
            <Feedback question={question} />
          </div>
          <ErrorNotice error={error} />
        </div>
        {closed ? (
          <button ref={next} type="button" className={button({ size: 'lg' })} onClick={advance}>
            {encounter ? t('reveal') : t('next')}
          </button>
        ) : (
          <div className={stack()}>
            <Keypad {...typing} />
            <button type="submit" className={button({ size: 'lg' })} disabled={!ready || pending}>
              {t('check')}
            </button>
            <label className={css({ display: 'flex', gap: '3', alignItems: 'center', minH: '12' })}>
              <input
                type="checkbox"
                checked={unitsFirst}
                onChange={({ target }) => {
                  setText('');
                  setUnitsFirst(target.checked);
                }}
                className={css({ boxSize: '6', flexShrink: '0', accentColor: 'action' })}
              />
              {t('unitsFirst')}
            </label>
          </div>
        )}
      </form>
    </div>
  );
};
