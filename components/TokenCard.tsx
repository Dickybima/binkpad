"use client";
import Link from "next/link";
import { ago, short, usd } from "@/lib/format";
import type { Token } from "@/lib/types";
import { Avatar, Progress } from "./ui";

export function TokenCard({ t }: { t: Token }) {
  return (
    <Link href={`/token/${t.address}`} className="panel flex min-h-52 min-w-0 flex-col p-4 transition hover:-translate-y-0.5 hover:border-muted">
      <div className="flex gap-3">
        <Avatar symbol={t.symbol} image={t.image} size={52} />
        <div className="min-w-0">
          <h3 className="truncate font-body! text-base font-semibold!">{t.name}</h3>
          <p className="truncate font-mono text-xs text-muted" suppressHydrationWarning>${t.symbol} · {ago(t.launchedAt)}</p>
          <p className="truncate font-mono text-[0.7rem] leading-5 text-muted">by {short(t.creator)}</p>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted">{t.description}</p>
      <div className="mt-auto flex items-baseline justify-between pt-3">
        <span className="eyebrow">Mcap</span><span className="font-display text-lg font-bold">{usd(t.marketCapUsd)}</span>
      </div>
      <div className="mt-2"><Progress value={t.progress} /></div>
      <p className="mt-2 text-right font-mono text-[0.65rem] text-muted">{t.graduated ? "GRADUATED" : `${t.progress.toFixed(1)}% BONDED`}</p>
    </Link>
  );
}

export const CardSkeletons = ({ n }: { n: number }) => Array.from({ length: n }, (_, i) => <div key={i} className="panel min-h-52 animate-pulse" />);
export const CARD_GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
