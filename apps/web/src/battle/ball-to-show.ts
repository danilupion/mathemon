import { type Balls, PARTS } from '@mathemon/domain/balls';

/** How many parts to draw: all of them when there's a whole one, or else those of the one being made. */
export const ballToShow = ({ balls, parts }: Balls): number => (balls > 0 ? PARTS : parts);
