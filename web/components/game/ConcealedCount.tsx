/** Opponents' concealed hand lengths are public even in a redacted room. */
export default function ConcealedCount({ count, className }: { count: number; className?: string }) {
  return (
    <span className={className} data-testid="opponent-tile-count">
      <strong className="text-base leading-5 tabular-nums">{count}</strong>{' '}
      <span className="sr-only">concealed </span>{count === 1 ? 'tile' : 'tiles'}
    </span>
  );
}
