"use client";
import Link from "next/link";
import { ago, price, short, usd } from "@/lib/format";
import type { Token } from "@/lib/types";
import { Official } from "./Official";
import { Avatar } from "./ui";
import { useT } from "./Lang";

export function TokenCard({ t }: { t: Token }) {
  const tr = useT();
  return (
    <Link href={`/token/${t.address}`} className="panel flex min-h-40 min-w-0 flex-col p-4 transition hover:-translate-y-0.5 hover:border-muted">
      <div className="flex gap-3">
        <Avatar symbol={t.symbol} image={t.image} size={52} />
        <div className="min-w-0">
          <h3 className="truncate font-body! text-base font-semibold!">{t.name}</h3>
          <p className="truncate font-mono text-xs text-muted" suppressHydrationWarning>${t.symbol} · {tr(ago(t.createdAt))}</p>
          <p className="truncate font-mono text-[0.7rem] leading-5 text-muted">{tr(`by ${short(t.creator)}`)}</p>
        </div>
      </div>
      <div className="mt-2 empty:hidden"><Official t={t} /></div>
      <div className="mt-auto flex items-baseline justify-between pt-3">
        <span className="eyebrow">{tr("Mcap")}</span><span className="font-display text-lg font-bold">{usd(t.marketCapUsd)}</span>
      </div>
      <p className="mt-1 flex justify-between font-mono text-[0.7rem] text-muted"><span>{price(t.priceUsd)}</span><span>{tr(`${t.quote} · ${t.feePct}% fee`)}</span></p>
    </Link>
  );
}

export const CardSkeletons = ({ n }: { n: number }) => Array.from({ length: n }, (_, i) => <div key={i} className="panel min-h-40 animate-pulse" />);
export const CARD_GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
