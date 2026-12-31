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

/** Part of the chart on screen: how many candle slots fit, and how many candles are hidden to the right. */
export type View = { count: number; back: number };
const MIN_SLOTS = 8, MAX_SLOTS = 120;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const defaultView = (total: number): View => ({ count: clamp(total, 24, 60), back: 0 });
export const firstShown = (total: number, v: View) => Math.max(0, Math.round(total - v.count - v.back));
export const pan = (total: number, v: View, by: number): View => ({ ...v, back: clamp(v.back + by, 0, Math.max(0, total - v.count)) });

/** Shows `factor` times as many candles, keeping the one at `at` (0 = left edge, 1 = right edge) in place. */
export function zoom(total: number, v: View, factor: number, at = 1): View {
  const count = clamp(v.count * factor, MIN_SLOTS, Math.max(MAX_SLOTS, total));
  return pan(total, { count, back: v.back }, (v.count - count) * (1 - at));
}
