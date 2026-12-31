import { css } from 'styled-system/css';

import { squaresOf } from './squares';

/** A QR code that opens an address when a camera looks at it. */
export const Code = ({ address, label }: { address: string; label: string }) => {
  const squares = squaresOf(address);
  const dark = squares.flatMap((row, y) =>
    row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : [])),
  );
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${squares.length} ${squares.length}`}
      shapeRendering="crispEdges"
      className={css({ w: 'full', h: 'auto' })}
    >
      <path d={dark.join('')} fill="black" />
    </svg>
  );
};
