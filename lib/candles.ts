import type { Trade } from "./types";

export type Candle = { t: number; o: number; h: number; l: number; c: number };

/** Groups trades into candles of `step` seconds. Each candle opens where the previous one closed. */
export function candles(trades: Trade[], step: number, quoteUsd: number): Candle[] {
  const out: Candle[] = [];
  const ordered = trades.filter((x) => x.tokens > 0 && x.quote > 0).sort((a, b) => a.timestamp - b.timestamp);
  for (const x of ordered) {
    const p = (x.quote / x.tokens) * quoteUsd;
    const t = Math.floor(x.timestamp / step) * step;
    const last = out[out.length - 1];
    if (last?.t === t) {
      last.h = Math.max(last.h, p);
      last.l = Math.min(last.l, p);
      last.c = p;
    } else {
      const o = last?.c ?? p;
      out.push({ t, o, h: Math.max(o, p), l: Math.min(o, p), c: p });
    }
  }
  return out;
}
