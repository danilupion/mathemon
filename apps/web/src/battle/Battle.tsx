'use client';

import type { Move } from '@mathemon/domain/battle';
import type { Answer } from '@mathemon/domain/grading';
import type { BattleView, TurnView } from '@mathemon/domain/views';

import { GRACE_MS } from '@mathemon/domain/battle';
import { solutionParts } from '@mathemon/domain/grading';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { catchUp } from '@/catch-up';
import { Answered } from '@/practice/Blocks';
import { Parts } from '@/practice/Parts';
import { QuestionForm } from '@/practice/QuestionForm';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { FocusedButton } from '@/ui/FocusedButton';
import { button, card, muted, stack, subtitle } from '@/ui/styles';

import { Clock } from './Clock';
import { End } from './End';
import { Scene } from './Scene';

/** The question of a turn, against the clock. */
const Asked = ({
  battle,
  question,
  onChange,
}: {
  battle: BattleView;
  question: NonNullable<BattleView['question']>;
  onChange: (battle: BattleView) => void;
}) => {
  const t = useTranslations('battle');
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [error, setError] = useState<string>();
  // The server gives a moment to what's on its way, and then says how it ended.
  useEffect(() => {
    if (!isTimeUp) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout>;
    let isGone = false;
    const wait = (): void => {
      timer = setTimeout(() => void ask(), GRACE_MS + 200);
    };
    const ask = async (): Promise<void> => {
      const answer = await callApi<BattleView>('POST', `/battles/${battle.id}/late`);
      if (isGone) {
        return;
      }
      if (answer.ok && answer.body.question === null) {
        onChange(answer.body);
        return;
      }
      setError(answer.ok ? undefined : answer.error);
      wait();
    };
    wait();
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
    // Once its time is up, only leaving the question stops it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTimeUp]);

  const send = async (answer: Answer, durationMs: number): Promise<boolean> => {
    setError(undefined);
    const sent = await callApi<BattleView>('POST', `/battles/${battle.id}/answers`, {
      question: question.id,
      answer,
      durationMs,
    });
    if (sent.ok) {
      onChange(sent.body);
    } else {
      setError(sent.error);
      catchUp(sent.error);
    }
    return false;
  };
  const { clock, move } = question;
  return (
    <div className={stack()}>
      {clock && <Clock {...clock} onEnd={() => setIsTimeUp(true)} />}
      <QuestionForm
        question={question}
        onAnswer={send}
        send={t(move === 'defend' ? 'dodge' : 'attack')}
        isStopped={isTimeUp}
      >
        <p
          role="status"
          className={cx(subtitle, css({ color: 'retry', _empty: { display: 'none' } }))}
        >
          {isTimeUp ? t('timeUp') : ''}
        </p>
        <ErrorNotice error={error} />
      </QuestionForm>
    </div>
  );
};

/** How the last turn went, with the right answer when it wasn't given. */
const Report = ({ battle, last }: { battle: BattleView; last: TurnView }) => {
  const t = useTranslations('battle');
  const { move, outcome, question } = last;
  const { child, rival } = battle;
  const isRight = outcome === 'right';
  const happened = (): string => {
    if (move === 'defend') {
      return t(isRight ? 'dodged' : 'hurt', { rival: rival.name, child: child.name });
    }
    return isRight
      ? t('hit', { attack: child[move], rival: rival.name, hits: move === 'strong' ? 2 : 1 })
      : t('missed', { attack: child[move], rival: rival.name });
  };
  return (
    <div className={stack({ gap: 'sm' })}>
      <p className={cx(subtitle, css({ color: isRight ? 'good' : 'retry' }))}>
        {outcome === 'late' && <>{t('timeUp')} </>}
        {happened()}
      </p>
      {!isRight && question.solution && (
        <div className={css({ p: '3', bg: 'sunken', borderRadius: 'xl' })}>
          <Answered
            blocks={question.prompt}
            answer={<Parts parts={solutionParts(question.response, question.solution)} />}
          />
        </div>
      )}
    </div>
  );
};

const attackButton = cx(
  button({ look: 'outline', size: 'lg' }),
  css({
    flexDirection: 'column',
    gap: '0',
    py: '2',
    lineHeight: '1.3',
    textWrap: 'balance',
    flex: '1',
    minW: '12rem',
  }),
);

/** A battle against a wild one: a turn each, until one of the two has no hearts left. */
export const Battle = ({ battle: first, skill }: { battle: BattleView; skill: string }) => {
  const t = useTranslations('battle');
  const [battle, setBattle] = useState(first);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const { id, childId, child, rival, question, moves, last, end } = battle;
  const arena = useRef<HTMLDivElement>(null);
  // With the clock running, nobody should have to look for the button: on a phone it's further down.
  useEffect(() => {
    if (question && (arena.current?.getBoundingClientRect().bottom ?? 0) > window.innerHeight) {
      arena.current?.scrollIntoView({ block: 'start' });
    }
    // Only when it's asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const act = async (path: string, body: object = {}): Promise<void> => {
    if (pending) {
      return;
    }
    setPending(true);
    setError(undefined);
    const answer = await callApi<BattleView>('POST', `/battles/${id}/${path}`, body);
    setPending(false);
    if (answer.ok) {
      setBattle(answer.body);
    } else {
      setError(answer.error);
      catchUp(answer.error);
    }
  };
  const take = (move: Move) => () => void act('turns', { move });

  const next = (): ReactNode =>
    moves.includes('defend') ? (
      <>
        <p>{t('attacks', { rival: rival.name, attack: rival.attack })}</p>
        <FocusedButton
          key={last?.question.id}
          className={button({ size: 'lg' })}
          aria-disabled={pending}
          onClick={take('defend')}
        >
          {t('defend')}
        </FocusedButton>
      </>
    ) : (
      <>
        <p>{t(last ? 'yourTurn' : 'appears', { rival: rival.name, child: child.name })}</p>
        <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '3' })}>
          <button
            type="button"
            className={attackButton}
            aria-disabled={pending}
            onClick={take('attack')}
          >
            {child.attack}
            <span className={cx(muted, css({ fontSize: 'sm', fontWeight: 'normal' }))}>
              {t('attackText')}
            </span>
          </button>
          {moves.includes('strong') && (
            <button
              type="button"
              className={attackButton}
              aria-disabled={pending}
              onClick={take('strong')}
            >
              {child.strong}
              <span className={cx(muted, css({ fontSize: 'sm', fontWeight: 'normal' }))}>
                {t('strongText')}
              </span>
            </button>
          )}
        </div>
        <button
          type="button"
          className={cx(button({ look: 'quiet' }), css({ alignSelf: 'center' }))}
          aria-disabled={pending}
          onClick={() => void act('flight')}
        >
          {t('flee')}
        </button>
      </>
    );

  return (
    <div className={stack()}>
      {!end && (
        <div
          className={css({
            // While there's a question a phone needs the room, and leaving then costs the turn.
            display: question ? { base: 'none', sm: 'flex' } : 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '3',
          })}
        >
          <h1 className={css({ fontWeight: 'bold', lineHeight: '1.3' })}>
            {t('title')} <span className={muted}>· {skill}</span>
          </h1>
          <Link
            href={`/jugar/${childId}`}
            className={cx(button({ look: 'quiet' }), css({ flexShrink: '0' }))}
          >
            {t('leave')}
          </Link>
        </div>
      )}
      <div ref={arena} className={cx(stack(), css({ scrollMarginTop: '2' }))}>
        <Scene battle={battle} />
        {question && (
          <Asked key={question.id} battle={battle} question={question} onChange={setBattle} />
        )}
      </div>
      {end && (
        <End
          battle={battle}
          end={end}
          pending={pending}
          onBall={(isThrown) => void act('ball', { throw: isThrown })}
        />
      )}
      {!question && !end && (
        <div className={cx(card, stack(), css({ textAlign: 'center', textWrap: 'balance' }))}>
          <div aria-live="polite">{last && <Report battle={battle} last={last} />}</div>
          {next()}
        </div>
      )}
      <ErrorNotice error={error} />
    </div>
  );
};
