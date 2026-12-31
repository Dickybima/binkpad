"use client";
import { useState } from "react";
import { useNode, useT } from "./Lang";
import { useWallet } from "./Wallet";

const COLORS = ["#ff8a3d", "#45d69b", "#ff5d73", "#4db8ff", "#bcff2f", "#c084fc"];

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

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  const tr = useT();
  return (
    <div role="group" aria-label={tr(label)} className="panel inline-flex max-w-full gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]">
      {options.map(([id, text]) => (
        <button key={id} onClick={() => onChange(id)} aria-pressed={value === id}
          className={`shrink-0 rounded-[3px] px-3 py-1.5 font-mono text-xs ${value === id ? "bg-acid text-bg" : "text-muted hover:text-fg"}`}>{tr(text)}</button>
      ))}
    </div>
  );
}

export function PageHead({ eyebrow, title, children, aside }: { eyebrow: string; title: string; children?: React.ReactNode; aside?: React.ReactNode }) {
  const tr = useT(), node = useNode();
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-line pb-6">
      <div className="max-w-2xl">
        <p className="eyebrow text-acid!">{tr(eyebrow)}</p>
        <h1 className="mt-2 text-3xl sm:text-[2.6rem] sm:leading-[1.1]">{tr(title)}</h1>
        {children && <p className="mt-3 text-muted sm:text-[1.05rem] sm:leading-relaxed">{node(children)}</p>}
      </div>
      {aside}
    </div>
  );
}

export const Page = ({ children }: { children: React.ReactNode }) => <div className="mx-auto max-w-6xl px-4 pb-20 pt-9 sm:px-8 sm:pt-12">{children}</div>;

export function Stats({ items, cols = 4 }: { items: [string, React.ReactNode][]; cols?: 3 | 4 }) {
  const tr = useT(), node = useNode();
  return (
    <dl className={`grid gap-px overflow-hidden rounded-md border border-line bg-line ${cols === 3 ? "grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0 bg-panel px-4 py-3.5 sm:px-5">
          <dt className="eyebrow truncate">{tr(k)}</dt>
          <dd className="mt-1.5 truncate font-display text-lg font-bold sm:text-2xl">{node(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Gate({ title, text }: { title: string; text: string }) {
  const { signIn } = useWallet();
  const tr = useT();
  return (
    <Empty title={title} text={text}><button onClick={signIn} className="btn btn-main">{tr("Sign in")}</button></Empty>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  const tr = useT();
  return (
    <div className="panel grid-dots px-6 py-16 text-center">
      <h2 className="text-2xl">{tr(title)}</h2>
      <p className="mx-auto mb-5 mt-3 max-w-lg text-sm leading-relaxed text-muted">{tr(text)}</p>
      {children}
    </div>
  );
}

export function Problem({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="panel p-6 text-sm text-muted">{useNode()(children)}</p>;
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-accent/60 bg-accent/10 px-4 py-3 text-sm leading-relaxed text-fg/90">{useNode()(children)}</p>;
}
