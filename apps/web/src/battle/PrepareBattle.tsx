'use client';

import type { BattleView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { stack, subtitle, unseen } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';
import { face, tile, tileName, tiles } from '@/ui/tiles';

import { catchUp } from './catch-up';

export interface Fighter {
  number: number;
  name: string;
}

export interface BattleSkill {
  id: string;
  name: string;
  mascot: number;
  /** The class that gives its tile a colour. */
  tone: string;
  /** It only brings Pokémon they have. */
  isMastered: boolean;
}

/** Who fights, and with what: choosing what starts it. */
export const PrepareBattle = ({
  child,
  fighters,
  skills,
}: {
  child: string;
  /** The first is chosen until another one is. */
  fighters: readonly [Fighter, ...Fighter[]];
  skills: readonly BattleSkill[];
}) => {
  const t = useTranslations('battle');
  const router = useRouter();
  const [fighter, setFighter] = useState(fighters[0].number);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const start = async (skill: string): Promise<void> => {
    if (pending) {
      return;
    }
    setPending(true);
    setError(undefined);
    const answer = await callApi<BattleView>('POST', `/children/${child}/battles`, {
      skill,
      fighter,
    });
    if (answer.ok) {
      router.push(`/combate/${answer.body.id}`);
    } else {
      setPending(false);
      setError(answer.error);
      catchUp(answer.error);
    }
  };
  return (
    <div className={stack({ gap: 'lg' })}>
      <fieldset className={css({ minW: '0' })}>
        <legend className={cx(subtitle, css({ pb: '3' }))}>{t('who')}</legend>
        <div
          className={css({
            display: 'flex',
            gap: '3',
            overflowX: 'auto',
            // Room for the ring around the one that's chosen.
            p: '1.5',
            mx: '-1.5',
          })}
        >
          {fighters.map(({ number, name }) => (
            <label
              key={number}
              className={css({
                // Its button goes with it, though it isn't seen.
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                flexShrink: '0',
                w: '28',
                p: '2',
                bg: 'surface',
                borderRadius: '2xl',
                borderWidth: '3px',
                borderColor: 'line',
                fontWeight: 'bold',
                fontSize: 'md',
                textAlign: 'center',
                cursor: 'pointer',
                _hover: { borderColor: 'action' },
                '&:has(:checked)': { borderColor: 'action', bg: 'sunken' },
                '&:has(:focus-visible)': {
                  outline: '3px solid token(colors.action)',
                  outlineOffset: '2px',
                },
              })}
            >
              <input
                type="radio"
                name="fighter"
                value={number}
                checked={number === fighter}
                onChange={() => setFighter(number)}
                className={unseen}
              />
              <PokemonImage species={number} alt="" className={css({ w: '20' })} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <section className={stack()} aria-labelledby="what">
        <h2 id="what" className={subtitle}>
          {t('what')}
        </h2>
        <ErrorNotice error={error} />
        <ul className={tiles}>
          {skills.map(({ id, name, mascot, tone, isMastered }) => (
            <li key={id} className={cx(tile, tone)}>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void start(id);
                }}
              >
                <SubmitButton data-face className={face} disabled={pending}>
                  <PokemonImage species={mascot} alt="" />
                  <span className={tileName}>{name}</span>
                  {isMastered && <span className={css({ fontSize: 'sm' })}>{t('mastered')}</span>}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
