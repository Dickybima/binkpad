"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { candles } from "@/lib/candles";
import { amount, price } from "@/lib/format";
import type { TokenDetail, Trade } from "@/lib/types";

const STEPS: [string, number][] = [["1m", 60], ["5m", 300], ["15m", 900], ["1h", 3600], ["4h", 14400], ["1d", 86400]];
const H = 330, RIGHT = 88, BOTTOM = 26;

export function Chart({ token, trades }: { token: TokenDetail; trades: Trade[] }) {
  // Draw at the real pixel width so labels stay readable on phones.
  const [W, setW] = useState(720);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry.contentRect.width))));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const [step, setStep] = useState(300);
  const [wantUsd, setInUsd] = useState(true);
  const inUsd = wantUsd && token.quoteUsd !== null;
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => candles(trades, step, inUsd && token.quoteUsd ? token.quoteUsd : 1).slice(-90), [trades, step, inUsd, token.quoteUsd]);

  const max = Math.max(...data.map((c) => c.h)), min = Math.min(...data.map((c) => c.l));
  const pad = (max - min) * 0.08 || max * 0.02 || 1;
  const y = (v: number) => ((max + pad - v) / (max - min + 2 * pad)) * (H - BOTTOM);
  const slot = (W - RIGHT) / Math.max(data.length, 24);
  const x = (i: number) => (i + 0.5) * slot;
  const label = (v: number) => (inUsd ? price(v) : amount(v));
  const time = (t: number) => new Date(t * 1000).toISOString().slice(step >= 14400 ? 5 : 11, step >= 14400 ? 10 : 16);
  const last = data[data.length - 1];
  const shown = data[hover ?? data.length - 1];

  return (
    <section className="panel p-4"><div ref={box}>
      <div className="flex items-center justify-between">
        <h2 className="eyebrow font-normal!">Price chart</h2>
        <button className="chip font-mono" onClick={() => setInUsd(!inUsd)} aria-label={`Show price in ${inUsd ? token.quote : "USD"}`}>{inUsd ? "USD" : token.quote} ⇄</button>
      </div>
      <div role="group" aria-label="Candle length" className="mt-2 flex gap-1">
        {STEPS.map(([name, s]) => <button key={name} aria-pressed={s === step} onClick={() => { setStep(s); setHover(null); }} className={`rounded-[3px] px-2.5 py-1 text-xs ${s === step ? "bg-panel2" : "text-muted hover:text-fg"}`}>{name}</button>)}
      </div>
      {!last ? <p className="grid h-64 place-items-center text-sm text-muted">No trades to draw yet. New ones take a minute or two to show up.</p> : (
        <>
          <p className="mt-3 truncate font-mono text-[0.68rem] text-muted">{time(shown.t)} UTC · O {label(shown.o)} · H {label(shown.h)} · L {label(shown.l)} · C {label(shown.c)}</p>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full font-mono text-[11px]" role="img" aria-label={`Price from ${label(data[0].o)} to ${label(last.c)} over the most recent trades`}
            onPointerMove={(e) => { const area = e.currentTarget.getBoundingClientRect(); const i = Math.floor((((e.clientX - area.left) / area.width) * W) / slot); setHover(i >= 0 && i < data.length ? i : null); }} onPointerLeave={() => setHover(null)}>
            {[0.1, 0.3, 0.5, 0.7, 0.9].map((f) => { const v = max + pad - f * (max - min + 2 * pad); return <g key={f}><line x1={0} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke="#29292f" strokeDasharray="2 4" /><text x={W - RIGHT + 8} y={y(v) + 4} fill="#8f897c">{label(v)}</text></g>; })}
            {data.map((c, i) => i % Math.ceil(data.length / Math.max(2, Math.floor(W / 110))) === 0 && <text key={c.t} x={x(i)} y={H - 6} fill="#8f897c" textAnchor={i ? "middle" : "start"}>{time(c.t)}</text>)}
            {data.map((c, i) => { const color = c.c >= c.o ? "#45d69b" : "#ff5d73"; return <g key={c.t} fill={color} stroke={color} opacity={hover === null || hover === i ? 1 : 0.55}><line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} /><rect x={x(i) - slot * 0.32} y={Math.min(y(c.o), y(c.c))} width={slot * 0.64} height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))} stroke="none" /></g>; })}
            <line x1={0} x2={W - RIGHT} y1={y(last.c)} y2={y(last.c)} stroke="#8f897c" strokeDasharray="1 3" />
            <rect x={W - RIGHT} y={y(last.c) - 9} width={RIGHT} height={18} fill="#45d69b" /><text x={W - RIGHT + 8} y={y(last.c) + 4} fill="#0b0b0d">{label(last.c)}</text>
          </svg>
          <p className="mt-2 text-xs text-muted">Built from the {trades.length} most recent trades.</p>
        </>
      )}
    </div></section>
  );
}
