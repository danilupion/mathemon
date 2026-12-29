/** Mathemon's ball: a Poké Ball with a plus for a button. */
export const Ball = ({ size = 128, className }: { size?: number; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a small fixed image
  <img src="/icon.svg" alt="" width={size} height={size} className={className} />
);
