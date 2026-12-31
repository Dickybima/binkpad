"use client";
import { useState } from "react";
import { useWallet } from "./Wallet";

const COLORS = ["#ff8a3d", "#45d69b", "#ff5d73", "#4d6bff", "#e6ff4a", "#c084fc"];

export function Avatar({ symbol, image, size }: { symbol: string; image?: string; size: number }) {
  const [failed, setFailed] = useState("");
  const color = COLORS[[...symbol].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center overflow-hidden rounded-[3px] font-mono font-bold text-bg" style={{ width: size, height: size, background: color, fontSize: size * 0.3 }}>
      {symbol.slice(0, 3) || "?"}
      {image && failed !== image && (
        // Token logos come from arbitrary hosts, so they skip the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(image)}
          // A server-rendered image can fail before React attaches onError.
          ref={(el) => { if (el?.complete && el.naturalWidth === 0) setFailed(image); }} className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

export function Progress({ value, tone = "acid", label = "Progress to graduation" }: { value: number; tone?: "acid" | "up"; label?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="flex gap-[3px]">
      {Array.from({ length: 20 }, (_, i) => {
        const fill = Math.min(1, Math.max(0, value / 5 - i));
        return (
          <span key={i} className="h-2 flex-1 bg-panel2">
            <span className={`block h-full ${tone === "up" ? "bg-up" : "bg-acid"}`} style={{ opacity: fill === 0 ? 0 : 0.4 + fill * 0.6 }} />
          </span>
        );
      })}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="panel inline-flex max-w-full gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]">
      {options.map(([id, text]) => (
        <button key={id} onClick={() => onChange(id)} aria-pressed={value === id}
          className={`shrink-0 rounded-[3px] px-3 py-1.5 font-mono text-xs ${value === id ? "bg-acid text-bg" : "text-muted hover:text-fg"}`}>{text}</button>
      ))}
    </div>
  );
}

export function PageHead({ eyebrow, title, children, aside }: { eyebrow: string; title: string; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-line pb-6">
      <div className="max-w-2xl">
        <p className="eyebrow text-acid!">{eyebrow}</p>
        <h1 className="mt-2 text-3xl sm:text-[2.6rem] sm:leading-[1.1]">{title}</h1>
        {children && <p className="mt-3 text-muted sm:text-[1.05rem] sm:leading-relaxed">{children}</p>}
      </div>
      {aside}
    </div>
  );
}

export const Page = ({ children }: { children: React.ReactNode }) => <div className="mx-auto max-w-6xl px-4 pb-20 pt-9 sm:px-8 sm:pt-12">{children}</div>;

export function Stats({ items, cols = 4 }: { items: [string, React.ReactNode][]; cols?: 3 | 4 }) {
  return (
    <dl className={`grid gap-px overflow-hidden rounded-md border border-line bg-line ${cols === 3 ? "grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0 bg-panel px-4 py-3.5 sm:px-5">
          <dt className="eyebrow truncate">{k}</dt>
          <dd className="mt-1.5 truncate font-display text-lg font-bold sm:text-2xl">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Gate({ title, text }: { title: string; text: string }) {
  const { signIn } = useWallet();
  return (
    <Empty title={title} text={text}><button onClick={signIn} className="btn btn-main">Sign in</button></Empty>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="panel grid-dots px-6 py-16 text-center">
      <h2 className="text-2xl">{title}</h2>
      <p className="mx-auto mb-5 mt-3 max-w-lg text-sm leading-relaxed text-muted">{text}</p>
      {children}
    </div>
  );
}

export const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="panel p-6 text-sm text-muted">{children}</p>;

export const Note = ({ children }: { children: React.ReactNode }) => <p className="rounded-md border border-accent/60 bg-accent/10 px-4 py-3 text-sm leading-relaxed text-fg/90">{children}</p>;
