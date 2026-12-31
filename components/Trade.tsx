"use client";
import Link from "next/link";
import { useState } from "react";
import { swap } from "@/lib/actions";
import { amount, usd } from "@/lib/format";
import type { Quote, Sort, Token, TokenList } from "@/lib/types";
import { getJson, useLive } from "@/lib/useLive";
import { Avatar, Page, PageHead, Problem, Progress, Tabs } from "./ui";
import { useWallet } from "./Wallet";

export function Trade() {
  const [size, setSize] = useState("0.1");
  const [sort, setSort] = useState<Sort>("mcap");
  const { data, error } = useLive<TokenList>(`/api/v1/token-launches?sort=${sort}&limit=30`, null, 20_000);
  return (
    <Page>
      <PageHead eyebrow="Trade" title="Two tap buys" aside={
        <div className="flex items-center gap-3"><span className="eyebrow">Size</span><Tabs label="Trade size" value={size} onChange={setSize} options={[["0.01", "0.01 OKB"], ["0.1", "0.1 OKB"], ["1", "1 OKB"]]} /></div>
      }>Pick a size and tap a token to see what you get after fees. Tap again to buy, with 3% slippage at most.</PageHead>
      <Tabs label="Order" value={sort} onChange={setSort} options={[["mcap", "Market cap"], ["graduating", "Graduating"], ["latest", "Latest"]]} />
      <div className="mt-4 grid gap-2">
        {error && !data ? <Problem>{error}</Problem> : !data ? Array.from({ length: 8 }, (_, i) => <div key={i} className="panel h-[70px] animate-pulse" />)
          : data.tokens.length ? data.tokens.map((t) => <Row key={`${t.address}-${size}`} t={t} size={size} />) : <Problem>Nothing here yet.</Problem>}
      </div>
    </Page>
  );
}

function Row({ t, size }: { t: Token; size: string }) {
  const { address, signIn, send } = useWallet();
  const [state, setState] = useState("");
  const [step, setStep] = useState<"quote" | "buy" | "busy">("quote");

  async function tap() {
    if (step === "buy" && !address) return signIn();
    setStep("busy");
    try {
      if (step === "quote") {
        setState("Pricing…");
        const q = await getJson<Quote>(`/api/v1/quote?token=${t.address}&side=buy&amount=${size}`);
        setState(`≈ ${amount(Number(q.amountOut))} $${t.symbol}`);
        setStep("buy");
        return;
      }
      await swap({ token: t.address, symbol: t.symbol, feePct: t.feePct, side: "buy", amount: size, slippagePct: 3, wallet: address, send, say: setState });
      setState(`Bought $${t.symbol} with ${size} OKB`);
    } catch (e) {
      setState((e as Error).message);
    }
    setStep("quote");
  }

  return (
    <div className="panel flex min-w-0 items-center gap-3 p-3">
      <Avatar symbol={t.symbol} image={t.image} size={42} />
      <div className="min-w-0 flex-1">
        <Link href={`/token/${t.address}`} className="block truncate font-semibold hover:underline">{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></Link>
        <div className="mt-1.5">{state ? <p role="status" className="break-words font-mono text-xs text-acid">{state}</p> : <div className="max-w-56"><Progress value={t.progress} /></div>}</div>
      </div>
      <div className="hidden text-right sm:block"><b className="font-display">{usd(t.marketCapUsd)}</b><p className="font-mono text-[0.65rem] text-muted">{t.graduated ? "GRADUATED" : `${t.progress.toFixed(1)}% THERE`}</p></div>
      <button onClick={tap} disabled={step === "busy"} className={`btn text-xs! ${step === "buy" ? "btn-main" : "btn-line"}`}>{step === "buy" ? (address ? "Confirm buy" : "Sign in") : `Buy ${size}`}</button>
    </div>
  );
}
