"use client";
import { Check, Copy, ExternalLink, Globe, Send, Share2, X } from "lucide-react";
import { useState } from "react";
import type { Address } from "viem";
import { LAUNCHPAD } from "@/lib/config";
import { ago, amount, price, short, usd } from "@/lib/format";
import type { TokenDetail, TokenPage, Trade } from "@/lib/types";
import { quoteOf } from "@/lib/quotes";
import { poolId } from "@/lib/uniswap";
import { useLive } from "@/lib/useLive";
import { BurnLine } from "./Burn";
import { Chart } from "./Chart";
import { officialStatus } from "@/lib/official";
import { Official } from "./Official";
import { TradePanel } from "./TradePanel";
import { Avatar, Page, Stats } from "./ui";
import { useT } from "./Lang";

const SOCIAL = [["twitter", "Twitter", X], ["telegram", "Telegram", Send], ["website", "Website", Globe]] as const;

function CopyButton({ value, children, className }: { value: () => string; children: React.ReactNode; className: string }) {
  const [done, setDone] = useState(false);
  return <button className={className} onClick={() => navigator.clipboard.writeText(value()).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => {})}>{children}{done ? <Check size={13} /> : <Copy size={13} />}</button>;
}

export function TokenView({ initial, side, amount: size }: { initial: TokenPage; side: "buy" | "sell"; amount: string }) {
  const tr = useT();
  const { data } = useLive<TokenPage>(`/api/v1/tokens/${initial.token.address}`, initial, 15_000);
  const { token: t, trades } = data ?? initial;
  const share = () => window.open(`https://x.com/intent/post?${new URLSearchParams({ text: `${t.name} $${t.symbol} on @binkpad_fun`, url: location.href })}`, "_blank", "noopener");
  return (
    <Page>
      <header className="flex flex-wrap items-start gap-4 border-b border-line pb-6">
        <Avatar symbol={t.symbol} image={t.image} size={70} />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="break-words text-3xl sm:text-4xl">{t.name}</h1><span className="font-mono text-muted">${t.symbol}</span><Official t={t} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton value={() => t.address} className="chip font-mono">{short(t.address)}</CopyButton>
            <span className="chip">X Layer</span>
            <span className="chip" suppressHydrationWarning>{tr(`Launched ${ago(t.createdAt)}`)}</span>
            <span className="chip font-mono">{tr(`by ${short(t.creator)}`)}</span>
            <a href={`https://www.geckoterminal.com/x-layer/pools/${poolId(LAUNCHPAD as Address, quoteOf(t.quote).address, t.address)}`} target="_blank" rel="noreferrer" className="chip"><ExternalLink size={12} />GeckoTerminal</a>
          </div>
          {SOCIAL.some(([key]) => t.socials[key]) && <div role="group" aria-label={tr("Token links")} className="mt-3 flex flex-wrap gap-2">
            {SOCIAL.map(([key, label, Icon]) => t.socials[key] && <a key={key} href={t.socials[key]} title={t.socials[key]} target="_blank" rel="noreferrer nofollow ugc" className="chip border-acid/50! text-acid!"><Icon size={13} />{tr(label)}</a>)}
          </div>}
        </div>
        <div className="flex gap-3"><CopyButton value={() => location.href} className="btn btn-line text-xs!">{tr("Copy link")}</CopyButton><button onClick={share} className="btn btn-main text-xs!"><Share2 size={14} />{tr("Share on X")}</button></div>
      </header>
      {officialStatus(t) === "copy" && <p role="alert" className="mt-6 rounded-md border border-down bg-down/10 px-4 py-3 text-sm">{tr("This is not Bink's token. It uses the Bink name, but the Bink wallet did not launch it.")}</p>}
      {officialStatus(t) === "official" && <BurnLine />}
      {t.description && <p className="mt-6 max-w-3xl whitespace-pre-line break-words text-sm leading-relaxed text-muted">{t.description}</p>}
      <div className="mt-6"><Stats items={[["Price", price(t.priceUsd)], ["Market cap", usd(t.marketCapUsd)], ["24h volume", usd(t.volume24hUsd)], ["24h change", t.change24h === null ? "n/a" : <span key="c" className={t.change24h >= 0 ? "text-up" : "text-down"}>{t.change24h >= 0 ? "+" : ""}{t.change24h.toFixed(1)}%</span>]]} /></div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6 max-lg:contents"><div className="min-w-0"><Chart token={t} trades={trades} /></div><div className="min-w-0 max-lg:order-last"><Trades t={t} trades={trades} ready={(data ?? initial).tradesReady} /></div></div>
        <div className="grid min-w-0 gap-6">
          <TradePanel t={t} startSide={side} startAmount={size} />
          <dl className="panel divide-y divide-line text-sm">
            {[["Supply", "1.00B"], ["Trading fee", `${t.feePct}%`], ["Paired with", t.quote], ["Liquidity", "Locked for good"], ["Fees go to", short(t.feeRecipient)], ["Token", short(t.address)]].map(([k, v]) => <div key={k} className="flex justify-between px-5 py-3"><dt className="text-muted">{tr(k)}</dt><dd className={v.startsWith("0x") ? "font-mono text-xs" : ""}>{tr(v)}</dd></div>)}
          </dl>
        </div>
      </div>
    </Page>
  );
}

function Trades({ t, trades, ready }: { t: TokenDetail; trades: Trade[]; ready: boolean }) {
  const tr = useT();
  return (
    <section className="panel">
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="eyebrow font-normal!">{tr("Recent trades")}</h2><span className="font-mono text-[0.68rem] text-muted">{tr(`${trades.length} shown`)}</span></div>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full min-w-[32rem] text-left font-mono text-xs">
          <thead className="sticky top-0 bg-panel text-muted"><tr>{["Type", t.quote, `$${t.symbol}`, "Trader", "Time"].map((h) => <th key={h} className="px-4 py-2.5 font-normal">{tr(h)}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {trades.map((x, i) => <tr key={`${x.txHash}-${i}`}><td className="px-4 py-2.5"><span className={`rounded-[3px] px-1.5 py-0.5 text-[0.62rem] font-bold ${x.side === "buy" ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>{tr(x.side.toUpperCase())}</span></td><td className="px-4">{amount(x.quote)}</td><td className="px-4">{amount(x.tokens)}</td><td className="px-4 text-muted">{short(x.trader)}</td><td className="px-4 text-muted" suppressHydrationWarning>{tr(ago(x.timestamp))}</td></tr>)}
          </tbody>
        </table>
        {!trades.length && <p className="p-6 text-sm text-muted">{tr(ready ? "No trades yet." : "Trade history is not available yet. New pools take a few minutes to be indexed.")}</p>}
      </div>
    </section>
  );
}
