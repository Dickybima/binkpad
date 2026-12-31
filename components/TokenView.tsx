"use client";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ago, amount, count, price, short, usd } from "@/lib/format";
import type { Quote, TokenDetail, Trade } from "@/lib/types";
import { getJson, useLive } from "@/lib/useLive";
import { Chart } from "./Chart";
import { Avatar, Page, Progress, Stats, Tabs } from "./ui";

type Data = { token: TokenDetail; trades: Trade[] };
const SOCIAL = { twitter: "X", telegram: "Telegram", discord: "Discord", website: "Website", farcaster: "Farcaster" };

function CopyButton({ value, children, className }: { value: () => string; children: React.ReactNode; className: string }) {
  const [done, setDone] = useState(false);
  return <button className={className} onClick={() => navigator.clipboard.writeText(value()).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => {})}>{children}{done ? <Check size={13} /> : <Copy size={13} />}</button>;
}

export function TokenView({ initial }: { initial: Data }) {
  const { data } = useLive<Data>(`/api/v1/tokens/${initial.token.address}`, initial, 15_000);
  const { token: t, trades } = data ?? initial;
  const share = () => window.open(`https://x.com/intent/post?${new URLSearchParams({ text: `${t.name} $${t.symbol} on Bink`, url: location.href })}`, "_blank", "noopener");
  return (
    <Page>
      <header className="flex flex-wrap items-start gap-4 border-b border-line pb-6">
        <Avatar symbol={t.symbol} image={t.image} size={70} />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="break-words text-3xl sm:text-4xl">{t.name}</h1><span className="font-mono text-muted">${t.symbol}</span>
            {t.graduated && <span className="rounded-[3px] bg-up/15 px-2 py-0.5 font-mono text-[0.65rem] tracking-wider text-up">GRADUATED</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton value={() => t.address} className="chip font-mono">{short(t.address)}</CopyButton>
            <span className="chip">Elysium</span>
            <span className="chip" suppressHydrationWarning>Launched {ago(t.launchedAt)}</span>
            <span className="chip font-mono">by {short(t.creator)}</span>
            {Object.entries(t.socials).map(([k, url]) => <a key={k} href={url} target="_blank" rel="noreferrer nofollow ugc" className="chip"><ExternalLink size={12} />{SOCIAL[k as keyof typeof SOCIAL]}</a>)}
          </div>
        </div>
        <div className="flex gap-3"><CopyButton value={() => location.href} className="btn btn-line text-xs!">Copy link</CopyButton><button onClick={share} className="btn btn-main text-xs!"><Share2 size={14} />Share on X</button></div>
      </header>
      {t.description && <p className="mt-6 max-w-3xl whitespace-pre-line break-words text-sm leading-relaxed text-muted">{t.description}</p>}
      <div className="mt-6"><Stats items={[["Price", price(t.priceUsd)], ["Market cap", usd(t.marketCapUsd)], ["24h volume", usd(t.volume24hUsd)], ["24h change", t.change24h === null ? "n/a" : <span key="c" className={t.change24h >= 0 ? "text-up" : "text-down"}>{t.change24h >= 0 ? "+" : ""}{t.change24h.toFixed(1)}%</span>]]} /></div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6 max-lg:contents"><div className="min-w-0"><Chart token={t} trades={trades} /></div><div className="min-w-0 max-lg:order-last"><Trades t={t} trades={trades} /></div></div>
        <div className="grid min-w-0 gap-6">
          {t.quote === "HYPE" ? <QuotePanel t={t} /> : <p className="panel p-5 text-sm text-muted">${t.symbol} is paired with {t.quote}. Bink prices HYPE pairs only for now.</p>}
          <section className="panel p-5">
            <div className="mb-3 flex items-center justify-between"><h2 className="eyebrow font-normal!">Graduation</h2><span className="font-mono text-sm">{t.progress.toFixed(1)}%</span></div>
            <Progress value={t.progress} tone="up" />
            <p className="mt-3 text-xs leading-relaxed text-muted">{t.graduated ? "Past the line. It still trades in the pool it launched in." : "Graduation is a price milestone in the pool. Reaching it moves nothing."}</p>
          </section>
          <dl className="panel divide-y divide-line text-sm">
            {[["Supply", amount(t.supply)], ["Trading fee", `${t.feePct}%`], ["Paired with", t.quote], ["Holders", count(t.holders)], ["Token", short(t.address)], ...(t.txHash ? [["Launch tx", short(t.txHash)]] : [])].map(([k, v]) => <div key={k} className="flex justify-between px-5 py-3"><dt className="text-muted">{k}</dt><dd className={v.startsWith("0x") ? "font-mono text-xs" : ""}>{v}</dd></div>)}
          </dl>
        </div>
      </div>
    </Page>
  );
}

function QuotePanel({ t }: { t: TokenDetail }) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [text, setText] = useState("");
  const [value, setValue] = useState("");
  useEffect(() => { const timer = setTimeout(() => setValue(text), 350); return () => clearTimeout(timer); }, [text]);
  const valid = /^\d{1,15}(\.\d{1,18})?$/.test(value) && Number(value) > 0;
  const { data, error, loading } = useLive<Quote>(valid ? `/api/v1/quote?token=${t.address}&side=${side}&amount=${value}` : null);
  const [pay, get] = side === "buy" ? ["HYPE", `$${t.symbol}`] : [`$${t.symbol}`, "HYPE"];
  return (
    <section className="panel raised p-5">
      <Tabs label="Side" value={side} onChange={(s) => { setSide(s); setText(""); setValue(""); }} options={[["buy", "Buy"], ["sell", "Sell"]]} />
      <label className="mt-4 block"><span className="eyebrow">You pay ({pay})</span><input className="field mt-1.5 font-mono" inputMode="decimal" placeholder="0.0" value={text} onChange={(e) => setText(e.target.value.replace(",", "."))} /></label>
      <div className="mt-4 flex items-baseline justify-between gap-3" aria-live="polite"><span className="eyebrow">You get</span><b className="truncate font-mono text-sm">{value && !valid ? "Enter a number" : error || (loading ? "Pricing…" : data ? `${amount(data.amountOut)} ${get}` : `0 ${get}`)}</b></div>
      <button disabled className="btn btn-main mt-4 w-full">{side === "buy" ? "Buy" : "Sell"} is not open yet</button>
      <p className="mt-3 text-xs leading-relaxed text-muted">Live quote after the {t.feePct}% fee. Bink cannot send swaps yet.</p>
    </section>
  );
}

function Trades({ t, trades }: { t: TokenDetail; trades: Trade[] }) {
  return (
    <section className="panel">
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="eyebrow font-normal!">Recent trades</h2><span className="font-mono text-[0.68rem] text-muted">{trades.length} shown</span></div>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full min-w-[32rem] text-left font-mono text-xs">
          <thead className="sticky top-0 bg-panel text-muted"><tr>{["Type", t.quote, `$${t.symbol}`, "Trader", "Time"].map((h) => <th key={h} className="px-4 py-2.5 font-normal">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {trades.map((x, i) => <tr key={`${x.txHash}-${i}`}><td className="px-4 py-2.5"><span className={`rounded-[3px] px-1.5 py-0.5 text-[0.62rem] font-bold ${x.side === "buy" ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>{x.side.toUpperCase()}</span></td><td className="px-4">{amount(x.quote)}</td><td className="px-4">{amount(x.tokens)}</td><td className="px-4 text-muted">{short(x.trader)}</td><td className="px-4 text-muted" suppressHydrationWarning>{ago(x.timestamp)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
