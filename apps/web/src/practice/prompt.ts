import type { Block, Part } from '@mathemon/domain/content';

export type Operation = Extract<Block, { type: 'operation' }>;

/** Whether something is missing in a part of a line, for the child to say. */
export const isMissing = (part: Part): boolean =>
  part.type === 'gap' || (part.type === 'fraction' && (part.n === null || part.d === null));

/** Whether a block has a place of its own for the answer. */
export const takesAnswer = (block: Block): boolean =>
  block.type === 'operation' ||
  (block.type === 'line' && block.large && block.parts.some(isMissing));

/** The operation set out in columns, when that's all the question is. */
export const columnOf = (blocks: readonly Block[]): Operation | undefined => {
  const [only] = blocks;
  return blocks.length === 1 && only?.type === 'operation' && only.layout === 'column'
    ? only
    : undefined;
};
