import { LOGO_ROWS } from "@/lib/logo";

/** Green B on a black tile. Keep app/icon.svg in step with this. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="-3 -2.5 18 18" shapeRendering="crispEdges" className={className} role="img" aria-label="Bink">
      <rect x={-3} y={-2.5} width={18} height={18} rx={3} fill="#000" shapeRendering="auto" />
      {LOGO_ROWS.flatMap((row, y) =>
        [...row.matchAll(/#+/g)].map((m) => <rect key={`${m.index}-${y}`} x={m.index} y={y} width={m[0].length} height={1.02} fill="#bcff2f" />),
      )}
    </svg>
  );
}
