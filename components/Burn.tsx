"use client";
import { ExternalLink, Flame } from "lucide-react";
import Link from "next/link";
import { CHAIN } from "@/lib/config";
import { ago, amount, count } from "@/lib/format";
import { OFFICIAL_TOKEN, OFFICIAL_WALLET } from "@/lib/official";
import type { BurnEvent, Burns } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { useT } from "./Lang";
import { Page, PageHead, Problem, Stats } from "./ui";

const LABEL = { launch: "Bought at launch", buy: "Bought back", burn: "Burned" };
const DEAD = "0x000000000000000000000000000000000000dEaD";
const pct = (share: number) => `${(share * 100).toFixed(2)}%`;
const useBurns = () => useLive<Burns>("/api/v1/burns", null, 30_000);

function Events({ events }: { events: BurnEvent[] }) {
  const tr = useT();
  return (
    <ul className="divide-y divide-line">
      {events.map((e) => (
        <li key={e.txHash + e.kind}>
          <a href={`${CHAIN.explorer}/tx/${e.txHash}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-panel2 sm:px-5">
            <span className={`flex w-32 shrink-0 items-center gap-2 font-semibold ${e.kind === "burn" ? "text-acid" : ""}`}>{e.kind === "burn" && <Flame size={14} aria-hidden />}{tr(LABEL[e.kind])}</span>
            <span className="min-w-0 flex-1 font-mono text-xs"><b className="whitespace-nowrap">{amount(e.amount)} $BINK</b>{e.okb > 0 && <span className="block text-muted sm:ml-3 sm:inline">{tr(`for ${amount(e.okb)} OKB`)}</span>}</span>
            <span suppressHydrationWarning className="shrink-0 font-mono text-xs text-muted">{tr(ago(e.timestamp))}</span>
            <ExternalLink size={13} className="shrink-0 text-muted" aria-label={tr("View transaction")} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Home page summary. Left out entirely when the chain cannot be read. */
export function BurnPanel() {
  const tr = useT();
  const { data, error } = useBurns();
  if (error && !data) return null;
  // Same height as the panel, so the page does not jump when it arrives.
  if (!data) return <div aria-hidden className="panel mt-12 h-[27rem] animate-pulse lg:h-64" />;
  return (
    <section aria-label={tr("Buyback and burn")} className="panel raised mt-12 grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="p-6 sm:p-8">
        <p className="eyebrow flex items-center gap-2 text-acid!"><Flame size={14} aria-hidden />{tr("Buyback and burn")}</p>
        <p className="mt-3 break-words font-display text-4xl font-extrabold sm:text-5xl">{count(Math.floor(data.burned))}</p>
        <p className="mt-2 text-muted">{tr("$BINK burned for good")} · <b className="text-fg">{pct(data.share)}</b> {tr("of supply")}</p>
        <p className="mt-6"><Link href="/burn" className="btn btn-main">{tr("See every burn")}</Link></p>
      </div>
      <div className="border-t border-line lg:border-l lg:border-t-0"><Events events={data.events.slice(0, 4)} /></div>
    </section>
  );
}

/** One line on the official token's own page. */
export function BurnLine() {
  const tr = useT();
  const { data } = useBurns();
  if (!data) return null;
  return <Link href="/burn" className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-acid/50 bg-acid/10 px-4 py-3 text-sm hover:border-acid"><Flame size={15} className="text-acid" aria-hidden /><b>{amount(data.burned)} $BINK</b><span>{tr("burned for good")} · {pct(data.share)} {tr("of supply")}</span><span className="ml-auto text-acid">{tr("See every burn")} →</span></Link>;
}

export function BurnView() {
  const tr = useT();
  const { data, error } = useBurns();
  return (
    <Page>
      <PageHead eyebrow="$BINK" title="Buyback and burn" aside={<Link href={`/token/${OFFICIAL_TOKEN}`} className="btn btn-line">{tr("Trade $BINK")}</Link>}>{tr("Bink's official wallet buys $BINK on the open market and sends it to an address nobody can spend from.")}</PageHead>
      {!data ? error ? <Problem>{error}</Problem> : <div className="panel h-40 animate-pulse" /> : (
        <>
          <Stats items={[["Burned", `${amount(data.burned)} $BINK`], ["Share of supply", pct(data.share)], ["Spent on $BINK", `${amount(data.okb)} OKB`], ["Burns", count(data.burns)]]} />
          <section className="panel mt-6"><h2 className="eyebrow border-b border-line px-4 py-3 font-normal! sm:px-5">{tr("History")}</h2><Events events={data.events} /></section>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            {tr("Everything here is read from X Layer, and new transactions show up within a few minutes.")}{" "}
            <a className="link" target="_blank" rel="noreferrer" href={`${CHAIN.explorer}/address/${OFFICIAL_WALLET}`}>{tr("Official wallet")}</a>{" · "}
            <a className="link" target="_blank" rel="noreferrer" href={`${CHAIN.explorer}/address/${DEAD}`}>{tr("Burn address")}</a>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">{tr("Past burns do not promise future ones, and a burn does not mean the price will rise.")}</p>
        </>
      )}
    </Page>
  );
}
