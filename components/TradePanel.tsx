"use client";
import { useEffect, useState } from "react";
import { formatUnits, type Address } from "viem";
import { swap } from "@/lib/actions";
import { CHAIN } from "@/lib/config";
import { isNative, quoteOf } from "@/lib/quotes";
import { amount as fmt } from "@/lib/format";
import { readContract, rpc } from "@/lib/rpc";
import type { Quote, TokenDetail } from "@/lib/types";
import { erc20Abi, type Side } from "@/lib/uniswap";
import { useLive } from "@/lib/useLive";
import { Tabs } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

export function TradePanel({ t, startSide, startAmount }: { t: TokenDetail; startSide: Side; startAmount: string }) {
  const tr = useT();
  const { address, signIn, send } = useWallet();
  const quote = quoteOf(t.quote);
  const [side, setSide] = useState<Side>(startSide);
  const [text, setText] = useState(startAmount);
  const [value, setValue] = useState(startAmount);
  const [slippage, setSlippage] = useState("3");
  const [held, setHeld] = useState<{ key: string; wei: bigint } | null>(null);
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; tx?: string } | null>(null);

  useEffect(() => { const timer = setTimeout(() => setValue(text), 350); return () => clearTimeout(timer); }, [text]);

  const key = `${address}:${side}`;
  useEffect(() => {
    if (!address) return;
    let live = true;
    const read = side === "sell" || !isNative(quote) ? readContract(side === "sell" ? t.address : quote.address, erc20Abi, "balanceOf", [address as Address]) : rpc("eth_getBalance", [address, "latest"]).then((r) => BigInt(r.result as string));
    read.then((wei) => live && setHeld({ key, wei }), () => {});
    return () => { live = false; };
  }, [address, side, t.address, quote, key, round]);

  const valid = /^\d{1,15}(\.\d{1,18})?$/.test(value) && Number(value) > 0;
  const { data, error, loading } = useLive<Quote>(valid ? `/api/v1/quote?token=${t.address}&side=${side}&amount=${value}` : null, null, 15_000);
  const [pay, get] = side === "buy" ? [t.quote, `$${t.symbol}`] : [`$${t.symbol}`, t.quote];
  const [payDecimals, getDecimals] = side === "buy" ? [quote.decimals, 18] : [18, quote.decimals];
  const wei = held?.key === key ? held.wei : null;

  async function go() {
    setBusy(true);
    setNote({ text: "Checking…" });
    try {
      const { receipt, expected } = await swap({ token: t.address, symbol: t.symbol, quote, side, amount: text, slippagePct: Number(slippage), wallet: address, send, say: (s) => setNote({ text: s }) });
      setNote({ text: `Done. You ${side === "buy" ? "bought" : "sold for"} about ${fmt(Number(formatUnits(expected, getDecimals)))} ${get}.`, tx: receipt.hash });
      setText("");
      setValue("");
      setRound((n) => n + 1);
    } catch (e) {
      setNote({ text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel raised p-5" aria-label={tr("Trade")}>
      <Tabs label="Side" value={side} onChange={(s) => { if (busy) return; setSide(s); setText(""); setValue(""); setNote(null); }} options={[["buy", "Buy"], ["sell", "Sell"]]} />
      <label className="mt-4 block"><span className="eyebrow">{tr(`You pay (${pay})`)}</span><input className="field mt-1.5 font-mono" inputMode="decimal" placeholder="0.0" value={text} disabled={busy} onChange={(e) => setText(e.target.value.replace(",", ".").trim())} /></label>
      {wei !== null && (
        <p className="mt-1.5 flex justify-between text-xs text-muted"><span>{tr(`You have ${fmt(Number(formatUnits(wei, payDecimals)))} ${pay}`)}</span>
          {(side === "sell" || !isNative(quote)) && wei > 0n && <span className="flex gap-3">{[50n, 100n].map((p) => <button key={p} className="link" disabled={busy} onClick={() => setText(formatUnits((wei * p) / 100n, payDecimals))}>{tr(p === 100n ? "All" : "Half")}</button>)}</span>}
        </p>
      )}
      <div className="mt-4 flex items-baseline justify-between gap-3" aria-live="polite"><span className="eyebrow">{tr("You get")}</span><b className="truncate font-mono text-sm">{tr(value && !valid ? "Enter a number" : error || (loading ? "Pricing…" : data ? `${fmt(Number(data.amountOut))} ${get}` : `0 ${get}`))}</b></div>
      <div className="mt-4 flex items-center justify-between gap-3"><span className="eyebrow">{tr("Max slippage")}</span><Tabs label="Max slippage" value={slippage} onChange={setSlippage} options={[["1", "1%"], ["3", "3%"], ["5", "5%"], ["10", "10%"]]} /></div>
      {address ? <button onClick={go} disabled={busy || !valid || text !== value || !data} className="btn btn-main mt-4 w-full">{tr(busy ? "Working…" : `${side === "buy" ? "Buy" : "Sell"} $${t.symbol}`)}</button> : <button onClick={signIn} className="btn btn-main mt-4 w-full">{tr("Sign in to trade")}</button>}
      {note && <p role="status" className="mt-3 break-words text-sm">{tr(note.text)} {note.tx && <a className="link" href={`${CHAIN.explorer}/tx/${note.tx}`} target="_blank" rel="noreferrer">{tr("View transaction")}</a>}</p>}
      <p className="mt-3 text-xs leading-relaxed text-muted">{tr(`Includes the ${t.feePct}% fee.`)}{t.quote === "WOKB" && side === "buy" && ` ${tr("If you hold too little WOKB, the rest is wrapped from your OKB first.")}`} {tr("Swaps go through Uniswap; if the price moves past your slippage, the trade cancels.")}</p>
    </section>
  );
}
