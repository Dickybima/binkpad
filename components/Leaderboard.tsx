"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ago, price, short, usd } from "@/lib/format";
import type { Token } from "@/lib/types";
import { Official } from "./Official";
import { Avatar, Page, PageHead, Problem, Tabs } from "./ui";
import { useT } from "./Lang";

export function Leaderboard({ tokens }: { tokens: Token[] | null }) {
  const tr = useT();
  const [tab, setTab] = useState<"tokens" | "creators">("tokens");
  const creators = useMemo(() => {
    const by = new Map<string, Token[]>();
    for (const t of tokens ?? []) by.set(t.creator, [...(by.get(t.creator) ?? []), t]);
    return [...by].map(([address, list]) => ({ address, list, total: list.reduce((n, t) => n + (t.marketCapUsd ?? 0), 0) })).sort((a, b) => b.total - a.total).slice(0, 50);
  }, [tokens]);
  const th = "px-4 py-3 text-left font-semibold";
  const td = "px-4 py-2.5";
  return (
    <Page>
      <PageHead eyebrow="Leaderboard" title="The largest names on the launchpad" aside={<Tabs label="Ranking" value={tab} onChange={setTab} options={[["tokens", "Tokens"], ["creators", "Creators"]]} />}>
        Tokens by market cap, and the wallets behind them, across the 300 newest launches.
      </PageHead>
      {!tokens ? <Problem>{tr("Market data is unavailable right now. Reload in a moment.")}</Problem> : !tokens.length ? <Problem>{tr("No tokens have launched yet.")}</Problem> : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="border-b border-line text-xs text-muted">
              {tab === "tokens" ? <tr>{["#", "Token", "Price", "Market cap", "Launched", "Creator"].map((h) => <th key={h} className={th}>{tr(h)}</th>)}</tr>
                : <tr>{["#", "Creator", "Combined market cap", "Tokens", "Largest"].map((h) => <th key={h} className={th}>{tr(h)}</th>)}</tr>}
            </thead>
            <tbody className="divide-y divide-line">
              {tab === "tokens" ? tokens.slice(0, 50).map((t, i) => (
                <tr key={t.address} className="hover:bg-panel2">
                  <td className={`${td} text-muted`}>{i + 1}</td>
                  <td className={td}><Link href={`/token/${t.address}`} className="flex items-center gap-2.5"><Avatar symbol={t.symbol} image={t.image} size={26} /><Official t={t} /><b>${t.symbol}</b><span className="max-w-44 truncate text-muted">{t.name}</span></Link></td>
                  <td className={`${td} font-mono`}>{price(t.priceUsd)}</td>
                  <td className={`${td} font-semibold`}>{usd(t.marketCapUsd)}</td>
                  <td className={`${td} text-muted`} suppressHydrationWarning>{tr(ago(t.createdAt))}</td>
                  <td className={`${td} font-mono text-xs text-muted`}>{short(t.creator)}</td>
                </tr>
              )) : creators.map((c, i) => (
                <tr key={c.address} className="hover:bg-panel2">
                  <td className={`${td} text-muted`}>{i + 1}</td>
                  <td className={`${td} font-mono text-xs`} title={c.address}>{short(c.address)}</td>
                  <td className={`${td} font-semibold`}>{c.total ? usd(c.total) : tr("n/a")}</td>
                  <td className={td}>{c.list.length}</td>
                  <td className={td}><Link href={`/token/${c.list[0].address}`} className="flex items-center gap-2.5"><Avatar symbol={c.list[0].symbol} image={c.list[0].image} size={26} /><b>${c.list[0].symbol}</b></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
