"use client";
import { Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { candles, defaultView, firstShown, pan, zoom, type View } from "@/lib/candles";
import { amount, price } from "@/lib/format";
import type { TokenDetail, Trade } from "@/lib/types";
import { useT } from "./Lang";

const STEPS: [string, number][] = [["1m", 60], ["5m", 300], ["15m", 900], ["1h", 3600], ["4h", 14400], ["1d", 86400]];
// Same as --color-up and --color-down, which the theme only inlines into utility classes.
const UP = "#16c784", DOWN = "#f6465d";
const H = 330, RIGHT = 88, BOTTOM = 26;

export function Chart({ token, trades }: { token: TokenDetail; trades: Trade[] }) {
  const tr = useT();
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
  const all = useMemo(() => candles(trades, step, inUsd && token.quoteUsd ? token.quoteUsd : 1).slice(-1000), [trades, step, inUsd, token.quoteUsd]);
  // Null until the reader zooms or drags, so the default keeps fitting new candles.
  const [custom, setView] = useState<View | null>(null);
  const view = custom ?? defaultView(all.length);
  const count = Math.round(view.count), start = firstShown(all.length, view);
  const data = all.slice(start, start + count);
  const change = (next: (v: View) => View) => { setHover(null); setView((v) => next(v ?? defaultView(all.length))); };

  const svg = useRef<SVGSVGElement>(null);
  const fingers = useRef(new Map<number, number>());
  const plot = W - RIGHT;
  const at = (clientX: number) => Math.min(1, Math.max(0, (clientX - (svg.current?.getBoundingClientRect().left ?? 0)) / plot));
  // React listens for wheel passively, which cannot stop the page from scrolling along.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const px = (d: number) => d * (e.deltaMode === 1 ? 16 : 1);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) change((v) => pan(all.length, v, (-px(e.deltaX) / plot) * v.count));
      else change((v) => zoom(all.length, v, Math.exp(Math.max(-60, Math.min(60, px(e.deltaY))) * 0.003), at(e.clientX)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const spread = () => { const xs = [...fingers.current.values()]; return Math.max(20, Math.abs(xs[0] - xs[1])); };
  function move(e: React.PointerEvent) {
    const before = fingers.current.get(e.pointerId);
    if (before === undefined) {
      const i = Math.floor((at(e.clientX) * plot) / slot);
      return setHover(i < data.length ? i : null);
    }
    if (fingers.current.size === 2) {
      const old = spread();
      fingers.current.set(e.pointerId, e.clientX);
      const xs = [...fingers.current.values()], factor = old / spread();
      return change((v) => zoom(all.length, v, factor, at((xs[0] + xs[1]) / 2)));
    }
    fingers.current.set(e.pointerId, e.clientX);
    const by = (e.clientX - before) / plot;
    if (by) change((v) => pan(all.length, v, by * v.count));
  }
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); setHover(null); };

  const max = Math.max(...data.map((c) => c.h)), min = Math.min(...data.map((c) => c.l));
  const pad = (max - min) * 0.08 || max * 0.02 || 1;
  const y = (v: number) => ((max + pad - v) / (max - min + 2 * pad)) * (H - BOTTOM);
  const slot = plot / count;
  const x = (i: number) => (i + 0.5) * slot;
  const label = (v: number) => (inUsd ? price(v) : amount(v));
  const time = (t: number) => new Date(t * 1000).toISOString().slice(step >= 14400 ? 5 : 11, step >= 14400 ? 10 : 16);
  const last = all[all.length - 1];
  const shown = data[hover ?? data.length - 1] ?? last;
  const every = Math.ceil(count / Math.max(2, Math.floor(W / 110)));
  const lastY = last ? y(last.c) : 0;
  const color = (c: { o: number; c: number }) => (c.c >= c.o ? UP : DOWN);

  return (
    <section className="panel p-4"><div ref={box}>
      <div className="flex items-center justify-between">
        <h2 className="eyebrow font-normal!">{tr("Price chart")}</h2>
        <button className="chip font-mono" onClick={() => setInUsd(!inUsd)} aria-label={tr(`Show price in ${inUsd ? token.quote : "USD"}`)}>{inUsd ? "USD" : token.quote} ⇄</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label={tr("Candle length")} className="flex gap-1">
        {STEPS.map(([name, s]) => <button key={name} aria-pressed={s === step} onClick={() => { setStep(s); setHover(null); setView(null); }} className={`rounded-[3px] px-2.5 py-1 text-xs ${s === step ? "bg-panel2" : "text-muted hover:text-fg"}`}>{name}</button>)}
      </div>
      {last && <div role="group" aria-label={tr("Zoom")} className="flex gap-1">
        {custom && <button onClick={() => { setView(null); setHover(null); }} className="chip">{tr("Reset")}</button>}
        <button aria-label={tr("Zoom out")} title={tr("Zoom out")} onClick={() => change((v) => zoom(all.length, v, 1.4))} className="chip"><Minus size={14} /></button>
        <button aria-label={tr("Zoom in")} title={tr("Zoom in")} onClick={() => change((v) => zoom(all.length, v, 1 / 1.4))} className="chip"><Plus size={14} /></button>
      </div>}
      </div>
      {!last ? <p className="grid h-64 place-items-center text-sm text-muted">{tr("No trades to draw yet. New ones take a minute or two to show up.")}</p> : (
        <>
          <p className="mt-3 truncate font-mono text-[0.68rem] text-muted">{time(shown.t)} UTC · O {label(shown.o)} · H {label(shown.h)} · L {label(shown.l)} · C {label(shown.c)}</p>
          <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full cursor-grab touch-pan-y select-none font-mono text-[11px] active:cursor-grabbing" role="img" aria-label={tr(`Price from ${label(data[0].o)} to ${label(last.c)} over the most recent trades`)}
            onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); if (fingers.current.size < 2) fingers.current.set(e.pointerId, e.clientX); }}
            onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={() => setHover(null)}>
            {[0.1, 0.3, 0.5, 0.7, 0.9].map((f) => { const v = max + pad - f * (max - min + 2 * pad); return <g key={f}><line x1={0} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke="#29292f" strokeDasharray="2 4" />{Math.abs(y(v) - lastY) > 16 && <text x={W - RIGHT + 8} y={y(v) + 4} fill="#8f897c">{label(v)}</text>}</g>; })}
            {data.map((c, i) => (start + i) % every === 0 && <text key={c.t} x={x(i)} y={H - 6} fill="#8f897c" textAnchor={x(i) < 24 ? "start" : "middle"}>{time(c.t)}</text>)}
            {data.map((c, i) => <g key={c.t} fill={color(c)} stroke={color(c)} opacity={hover === null || hover === i ? 1 : 0.55}><line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} /><rect x={x(i) - slot * 0.35} y={Math.min(y(c.o), y(c.c))} width={slot * 0.7} height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))} stroke="none" /></g>)}
            {lastY >= 0 && lastY <= H - BOTTOM && <><line x1={0} x2={plot} y1={lastY} y2={lastY} stroke={color(last)} strokeDasharray="1 3" />
            <rect x={plot} y={lastY - 9} width={RIGHT} height={18} fill={color(last)} /><text x={plot + 8} y={lastY + 4} fill="#0b0b0d">{label(last.c)}</text></>}
          </svg>
          <p className="mt-2 text-xs text-muted">{tr(`Built from the ${trades.length} most recent trades. Scroll or pinch to zoom, drag to move.`)}</p>
        </>
      )}
    </div></section>
  );
}
