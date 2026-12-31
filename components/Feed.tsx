"use client";
import Link from "next/link";
import { ago, amount, usd } from "@/lib/format";
import type { FeedTrade } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { Official } from "./Official";
import { Avatar } from "./ui";
import { useT } from "./Lang";

/** Trades of Bink tokens, running across the home page. */
export function Feed() {
  const tr = useT();
  const { data, error } = useLive<FeedTrade[]>("/api/v1/feed", null, 8_000);
  return (
    <section aria-label={tr("Live trades")} className="flex h-12 border-y border-line bg-panel">
      <h2 className="z-10 flex shrink-0 items-center gap-2 border-r border-line bg-panel px-4 font-mono! text-[0.68rem]! font-bold! uppercase tracking-wider! sm:px-6"><span aria-hidden className="size-2 animate-pulse rounded-full bg-up motion-reduce:animate-none" />{tr("Live")}<span className="hidden sm:inline">{tr(" trades")}</span></h2>
      {!data?.length ? <p className="self-center truncate px-5 text-xs text-muted">{tr(data ? "The next buy or sell of a Bink token shows up here." : error ? "Trades could not load right now." : "Loading trades…")}</p> : (
        <div className="min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto">
          {/* Two equal halves, each at least as wide as the bar, so the loop has no seam. */}
          <div className="marquee grid h-full w-max min-w-[200%] grid-cols-2" style={{ animationDuration: `${Math.max(24, data.length * 5)}s` }}>
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1} className="flex">
                {data.map((x) => (
                  <li key={`${x.txHash}:${x.token.address}:${x.side}`} className="shrink-0">
                    <Link href={`/token/${x.token.address}`} tabIndex={copy ? -1 : undefined} className="flex h-full items-center gap-2 whitespace-nowrap px-5 font-mono text-xs hover:bg-panel2">
                      <Avatar symbol={x.token.symbol} image={x.token.image} size={20} />
                      <span className={`font-bold uppercase ${x.side === "buy" ? "text-up" : "text-down"}`}>{tr(x.side)}</span>
                      <b>${x.token.symbol}</b><Official t={x.token} />
                      <span>{amount(x.quote)} {x.token.quote}</span>
                      {x.usd !== null && <span className="text-muted">{usd(x.usd)}</span>}
                      <span className="text-muted">{tr(ago(x.timestamp))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
