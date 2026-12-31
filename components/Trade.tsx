"use client";
import Link from "next/link";
import { useState } from "react";
import { amount, usd } from "@/lib/format";
import type { Quote, Sort, Token, TokenList } from "@/lib/types";
import { getJson, useLive } from "@/lib/useLive";
import { Avatar, Note, Page, PageHead, Problem, Progress, Tabs } from "./ui";

export function Trade() {
  const [size, setSize] = useState("0.5");
  const [sort, setSort] = useState<Sort>("mcap");
  const { data, error } = useLive<TokenList>(`/api/v1/token-launches?sort=${sort}&limit=60`, null, 20_000);
  const pairs = data?.tokens.filter((t) => t.quote === "HYPE").slice(0, 30);
  return (
    <Page>
      <PageHead eyebrow="Trade" title="One tap pricing" aside={
        <div className="flex items-center gap-3"><span className="eyebrow">Size</span><Tabs label="Trade size" value={size} onChange={setSize} options={[["0.1", "0.1 HYPE"], ["0.5", "0.5 HYPE"], ["1", "1 HYPE"]]} /></div>
      }>Choose a size, then tap a HYPE pair to see exactly what you would get after fees.</PageHead>
      <Note>Quotes are live. Bink cannot send swaps yet, so tapping a token never spends anything.</Note>
      <div className="mt-6"><Tabs label="Order" value={sort} onChange={setSort} options={[["mcap", "Market cap"], ["graduating", "Graduating"], ["latest", "Latest"]]} /></div>
      <div className="mt-4 grid gap-2">
        {error && !data ? <Problem>{error}</Problem> : pairs ? pairs.map((t) => <Row key={`${t.address}-${size}`} t={t} size={size} />) : Array.from({ length: 8 }, (_, i) => <div key={i} className="panel h-[70px] animate-pulse" />)}
      </div>
    </Page>
  );
}

function Row({ t, size }: { t: Token; size: string }) {
  const [state, setState] = useState("");
  async function quote() {
    setState("Pricing…");
    try {
      const q = await getJson<Quote>(`/api/v1/quote?token=${t.address}&side=buy&amount=${size}`);
      setState(`≈ ${amount(q.amountOut)} $${t.symbol}`);
    } catch (e) {
      setState((e as Error).message);
    }
  }
  return (
    <div className="panel flex min-w-0 items-center gap-3 p-3">
      <Avatar symbol={t.symbol} image={t.image} size={42} />
      <div className="min-w-0 flex-1">
        <Link href={`/token/${t.address}`} className="block truncate font-semibold hover:underline">{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></Link>
        <div className="mt-1.5 max-w-56">{state ? <p role="status" className="truncate font-mono text-xs text-acid">{state}</p> : <Progress value={t.progress} />}</div>
      </div>
      <div className="hidden text-right sm:block"><b className="font-display">{usd(t.marketCapUsd)}</b><p className="font-mono text-[0.65rem] text-muted">{t.graduated ? "GRADUATED" : `${t.progress.toFixed(1)}% BONDED`}</p></div>
      <button onClick={quote} disabled={state === "Pricing…"} className="btn btn-line text-xs!">Quote {size}</button>
    </div>
  );
}
