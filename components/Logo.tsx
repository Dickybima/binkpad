import { LOGO_ROWS } from "@/lib/logo";

export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={(size * 13) / 12} viewBox="0 0 12 13" shapeRendering="crispEdges" className={className} role="img" aria-label="Bink">
      {LOGO_ROWS.flatMap((row, y) =>
        [...row.matchAll(/#+|o+/g)].map((m) => (
          <rect key={`${m.index}-${y}`} x={m.index} y={y} width={m[0].length} height={1.02} fill={m[0][0] === "#" ? "#4d6bff" : "#e6ff4a"} />
        )),
      )}
    </svg>
  );
}
