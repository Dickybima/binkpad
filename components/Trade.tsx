"use client";
import Link from "next/link";
import { useState } from "react";
import { swap } from "@/lib/actions";
import { quoteOf } from "@/lib/quotes";
import { amount, plain, usd } from "@/lib/format";
import type { Quote, Sort, Token, TokenList } from "@/lib/types";
import { getJson, useLive } from "@/lib/useLive";
import { Official } from "./Official";
import { Avatar, Page, PageHead, Problem, Tabs } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

export function Trade() {
  const tr = useT();
  const [size, setSize] = useState("5");
  const [sort, setSort] = useState<Sort>("mcap");
  const { data, error } = useLive<TokenList>(`/api/v1/token-launches?sort=${sort}&limit=30`, null, 20_000);
  return (
    <Page>
      <PageHead eyebrow="Trade" title="Two tap buys" aside={
        <div className="flex items-center gap-3"><span className="eyebrow">{tr("Size")}</span><Tabs label="Trade size" value={size} onChange={setSize} options={[["1", "$1"], ["5", "$5"], ["25", "$25"], ["100", "$100"]]} /></div>
      }>{tr("Pick a size and tap a token to see what you get after fees. Tap again to buy, paying in the currency it is paired with, with 3% slippage at most.")}</PageHead>
      <Tabs label="Order" value={sort} onChange={setSort} options={[["mcap", "Market cap"], ["latest", "Latest"]]} />
      <div className="mt-4 grid gap-2">
        {error && !data ? <Problem>{error}</Problem> : !data ? Array.from({ length: 8 }, (_, i) => <div key={i} className="panel h-[70px] animate-pulse" />)
          : data.tokens.length ? data.tokens.map((t) => <Row key={`${t.address}-${size}`} t={t} size={size} />) : <Problem>{tr("Nothing here yet.")}</Problem>}
      </div>
    </Page>
  );
}

function Row({ t, size }: { t: Token; size: string }) {
  const tr = useT();
  const { address, signIn, send } = useWallet();
  const [state, setState] = useState("");
  const [step, setStep] = useState<"quote" | "buy" | "busy">("quote");

  async function tap() {
    if (step === "buy" && !address) return signIn();
    if (!t.quoteUsd) return setState(`The ${t.quote} price is unavailable right now.`);
    setStep("busy");
    const pay = plain(Number(size) / t.quoteUsd, quoteOf(t.quote).decimals);
    try {
      if (step === "quote") {
        setState("Pricing…");
        const q = await getJson<Quote>(`/api/v1/quote?token=${t.address}&side=buy&amount=${pay}`);
        setState(`${pay} ${t.quote} ≈ ${amount(Number(q.amountOut))} $${t.symbol}`);
        setStep("buy");
        return;
      }
      await swap({ token: t.address, symbol: t.symbol, quote: quoteOf(t.quote), side: "buy", amount: pay, slippagePct: 3, wallet: address, send, say: setState });
      setState(`Bought $${t.symbol} with ${pay} ${t.quote}`);
    } catch (e) {
      setState((e as Error).message);
    }
    setStep("quote");
  }

  return (
    <div className="panel flex min-w-0 items-center gap-3 p-3">
      <Avatar symbol={t.symbol} image={t.image} size={42} />
      <div className="min-w-0 flex-1">
        <Link href={`/token/${t.address}`} className="block truncate font-semibold hover:underline"><Official t={t} />{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></Link>
        <p role="status" className={`mt-1 break-words font-mono text-xs ${state ? "text-acid" : "text-muted"}`}>{tr(state || `${t.quote} pair · ${t.feePct}% fee`)}</p>
      </div>
      <div className="hidden text-right sm:block"><b className="font-display">{usd(t.marketCapUsd)}</b><p className="font-mono text-[0.65rem] text-muted">{tr("MARKET CAP")}</p></div>
      <button onClick={tap} disabled={step === "busy"} className={`btn text-xs! ${step === "buy" ? "btn-main" : "btn-line"}`}>{tr(step === "buy" ? (address ? "Confirm buy" : "Sign in") : `Buy $${size}`)}</button>
    </div>
  );
}
