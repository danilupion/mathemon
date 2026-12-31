'use client';

import type { Answer } from '@mathemon/domain/grading';
import type { QuestionView } from '@mathemon/domain/views';

import { plainText } from '@mathemon/domain/content';
import { answerParts } from '@mathemon/domain/grading';
import { MAX_DURATION_MS } from '@mathemon/domain/requests';
import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { button, card, stack, unseen } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

import { Keypad } from './AnswerPad';
import { Prompt } from './Blocks';
import { Choice } from './Choice';
import { type Draft, emptyBox, emptyDraft, toAnswer } from './draft';
import { inset } from './inset';
import { Parts } from './Parts';
import { Place } from './Place';
import { columnOf } from './prompt';
import { useUnitsFirst } from './units-first';
import { type Boxes, Fields, InPlace } from './Written';

/**
 * A question with where to answer it: boxes and a keypad, options or slots. It starts afresh with each question, which
 * is why it's given its id as `key`.
 */
export const QuestionForm = ({
  question,
  onAnswer,
  send,
  note,
  isStopped = false,
  goOn,
  children,
}: {
  question: QuestionView;
  /** Sends an answer and how long it took. It says whether to write it again. */
  onAnswer: (answer: Answer, durationMs: number) => Promise<boolean>;
  /** What the button that sends it says. */
  send: string;
  /** Under that button. */
  note?: ReactNode;
  /** It takes nothing more, though it isn't closed. */
  isStopped?: boolean;
  /** In place of the keypad once it's closed, to leave it. */
  goOn?: ReactNode;
  /** Under the question: how it went. */
  children?: ReactNode;
}) => {
  const t = useTranslations('round');
  const { prompt, response, closed } = question;
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(response));
  const [box, setBox] = useState(0);
  const [pending, setPending] = useState(false);
  const [unitsFirst, setUnitsFirst] = useUnitsFirst();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const first = useRef<HTMLButtonElement & HTMLInputElement>(null);
  const shownAt = useRef(0);
  const tries = question.attempts.length;
  // The question, and each try at it, starts its time and is ready to be written.
  useEffect(() => {
    shownAt.current = performance.now();
    if (!closed) {
      (inputs.current[0] ?? first.current)?.focus();
    }
  }, [closed, tries]);

  const write = (change: Partial<Draft>): void => setDraft({ ...draft, ...change });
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
    if (pending || isStopped || !given) {
      return;
    }
    setPending(true);
    const took = Math.round(performance.now() - shownAt.current);
    const isAgain = await onAnswer(given, Math.min(took, MAX_DURATION_MS));
    setPending(false);
    // An order can be put right from where it is; what's written is written again.
    if (isAgain && response.kind !== 'place') {
      clear();
    }
  };
  const type = (at: number, value: string): void =>
    write({ texts: draft.texts.map((each, index) => (index === at ? value : each)) });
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
        {children}
      </div>
      {closed ? (
        goOn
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
          <SubmitButton
            className={button({ size: 'lg' })}
            aria-disabled={!given || pending || isStopped}
          >
            {send}
          </SubmitButton>
          {note}
          {inColumns && (
            <label className={css({ display: 'flex', gap: '3', alignItems: 'center', minH: '12' })}>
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
  );
};
