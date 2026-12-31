'use client';

import type { Answer } from '@mathemon/domain/grading';
import type { AnsweredView, EncounterView, QuestionView, RoundView } from '@mathemon/domain/views';

import { partsText } from '@mathemon/domain/content';
import { answerParts, solutionParts } from '@mathemon/domain/grading';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { catchUp } from '@/catch-up';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { FocusedButton } from '@/ui/FocusedButton';
import { button, muted, stack, subtitle, unseen } from '@/ui/styles';

import { Explanation } from './Blocks';
import { Encounter } from './Encounter';
import { PrintRound } from './Paper';
import { Parts } from './Parts';
import { QuestionForm } from './QuestionForm';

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
  const [error, setError] = useState<string>();

  const question = questions[index];
  if (!question) {
    return (
      encounter && (
        <Encounter encounter={encounter} questions={questions} round={round} names={names} />
      )
    );
  }

  const isAtTheEnd = round.correction === 'end';
  const goOn = (now: readonly QuestionView[]): void =>
    setIndex(now.findIndex((each) => !each.closed));
  const answer = async (given: Answer, durationMs: number): Promise<boolean> => {
    setError(undefined);
    const sent = await callApi<AnsweredView>('POST', `/questions/${question.id}/attempts`, {
      answer: given,
      durationMs,
    });
    if (!sent.ok) {
      setError(sent.error);
      catchUp(sent.error);
      return false;
    }
    const { question: answered, encounter: met, corrected } = sent.body;
    const now = corrected ?? questions.map((each) => (each.id === answered.id ? answered : each));
    setQuestions(now);
    setEncounter(met);
    // Nobody is told how it went until the end, so there's nothing to stop for.
    if (isAtTheEnd) {
      goOn(now);
    }
    return !answered.closed;
  };
  const isLast = questions.filter(({ closed }) => !closed).length === 1;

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
      <QuestionForm
        key={question.id}
        question={question}
        onAnswer={answer}
        send={isAtTheEnd ? t(isLast ? 'handIn' : 'next') : t('check')}
        note={
          isAtTheEnd && (
            <p className={cx(muted, css({ fontSize: 'sm', textAlign: 'center' }))}>
              {t('atTheEnd')}
            </p>
          )
        }
        goOn={
          <FocusedButton className={button({ size: 'lg' })} onClick={() => goOn(questions)}>
            {encounter ? t('reveal') : t('next')}
          </FocusedButton>
        }
      >
        <div aria-live="polite">
          <Feedback question={question} />
        </div>
        <ErrorNotice error={error} />
      </QuestionForm>
      {questions.some(({ closed }) => !closed) && (
        <PrintRound questions={questions} names={names} />
      )}
    </div>
  );
};
