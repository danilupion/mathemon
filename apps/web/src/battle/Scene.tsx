import type { BattleView, FighterView } from '@mathemon/domain/views';

import { LIVES } from '@mathemon/domain/battle';
import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';
import { Meadow } from '@/ui/Meadow';
import { unseen } from '@/ui/styles';

import { BallParts } from './BallParts';

const Hearts = ({ lives, total }: { lives: number; total: number }) => {
  const t = useTranslations('battle');
  return (
    <span className={css({ display: 'inline-flex', gap: '0.5' })}>
      <span className={unseen}>{t('hearts', { lives, total })}</span>
      {Array.from({ length: total }, (_, index) => (
        <svg
          key={index}
          viewBox="0 0 24 22"
          aria-hidden
          className={cx(
            css({ w: { base: '4', md: '5' }, transition: 'opacity 0.3s 0.4s' }),
            index < lives ? css({ fill: 'dex' }) : css({ fill: 'edge', opacity: '0.45' }),
          )}
        >
          <path d="M12 21C4 15 1 11 1 6.8A5.8 5.8 0 0 1 12 4a5.8 5.8 0 0 1 11 2.8C23 11 20 15 12 21z" />
        </svg>
      ))}
    </span>
  );
};

/** What each one does as a turn ends. The child's is on the left and looks right. */
const moves = {
  none: undefined,
  attackRight: css({ animation: 'attackRight 0.6s ease-in-out' }),
  attackLeft: css({ animation: 'attackLeft 0.6s ease-in-out' }),
  hit: css({ animation: 'hit 0.6s 0.3s ease-in-out' }),
  dodge: css({ animation: 'dodge 0.6s 0.15s ease-in-out' }),
  faint: css({ animation: 'faint 0.8s 0.9s ease-in forwards' }),
  leave: css({ animation: 'flee 0.8s 0.9s ease-in forwards' }),
};
type Motion = keyof typeof moves;

const motionsOf = ({ last, end }: BattleView): { child: Motion; rival: Motion } => {
  if (end) {
    if (end.won) {
      return { child: 'none', rival: end.rival === 'gone' ? 'leave' : 'hit' };
    }
    return { child: 'faint', rival: 'none' };
  }
  if (!last) {
    return { child: 'none', rival: 'none' };
  }
  const isRight = last.outcome === 'right';
  return last.move === 'defend'
    ? { child: isRight ? 'dodge' : 'hit', rival: 'attackLeft' }
    : { child: 'attackRight', rival: isRight ? 'hit' : 'dodge' };
};

const Fighter = ({
  fighter,
  total,
  motion,
  isMirrored = false,
  isSmall,
}: {
  fighter: FighterView;
  total: number;
  motion: Motion;
  isMirrored?: boolean;
  isSmall: boolean;
}) => (
  <div
    className={css({
      display: 'flex',
      // On a phone with a question to answer, side by side: it takes less.
      flexDirection: isSmall
        ? { base: isMirrored ? 'row-reverse' : 'row', sm: 'column' }
        : 'column',
      alignItems: 'center',
      gap: '1',
      minW: '0',
    })}
  >
    <p
      className={css({
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        px: isSmall ? { base: '2', sm: '3' } : '3',
        py: '1',
        bg: 'surface',
        borderRadius: 'xl',
        fontWeight: 'bold',
        lineHeight: '1.3',
        fontSize: isSmall ? { base: 'sm', sm: 'md', md: 'lg' } : { base: 'md', md: 'lg' },
      })}
    >
      {fighter.name}
      <Hearts lives={fighter.lives} total={total} />
    </p>
    <div className={moves[motion]}>
      <div className={css({ animation: 'breathe 2.4s ease-in-out infinite' })}>
        <PokemonImage
          species={fighter.species}
          alt=""
          className={cx(
            isMirrored && css({ transform: 'scaleX(-1)' }),
            isSmall
              ? css({ w: { base: '14', sm: '20', md: '32' } })
              : css({ w: { base: '32', md: '52' } }),
          )}
        />
      </div>
    </div>
  </div>
);

/** The two of them in the meadow, with what they can still take. Smaller while there's a question to answer. */
export const Scene = ({ battle }: { battle: BattleView }) => {
  const { child, rival, end, question } = battle;
  const motions = motionsOf(battle);
  const turn = `${battle.last?.question.id ?? ''} ${end?.rival ?? ''}`;
  return (
    <Meadow
      className={css({
        w: 'full',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        gap: '2',
        px: { base: '3', md: '12' },
        pt: '3',
        pb: '2',
      })}
    >
      <Fighter
        key={`child ${turn}`}
        fighter={child}
        total={LIVES.child}
        motion={motions.child}
        isMirrored
        isSmall={question !== null}
      />
      {end?.rival === 'caught' ? (
        <div className={css({ p: '4', animation: 'caughtBall 1.6s ease-out' })}>
          <BallParts parts={3} className={css({ w: { base: '24', md: '36' } })} />
        </div>
      ) : (
        <Fighter
          key={`rival ${turn}`}
          fighter={rival}
          total={LIVES.rival}
          motion={motions.rival}
          isSmall={question !== null}
        />
      )}
    </Meadow>
  );
};
