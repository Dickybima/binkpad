"use client";
import { useEffect, useState } from "react";
import { formatUnits, parseEther, parseUnits, type Address } from "viem";
import { swap } from "@/lib/actions";
import { CHAIN } from "@/lib/config";
import { isNative, quoteOf, type QuoteSymbol } from "@/lib/quotes";
import { amount as fmt } from "@/lib/format";
import { readContract, rpc } from "@/lib/rpc";
import type { Quote, Token } from "@/lib/types";
import { erc20Abi, type Side } from "@/lib/uniswap";
import { useLive } from "@/lib/useLive";
import { Tabs } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

/** One-tap buy sizes, in the currency the token is paired with. */
const SIZES: Record<QuoteSymbol, string[]> = { OKB: ["0.1", "0.5", "1"], WOKB: ["0.1", "0.5", "1"], USDG: ["10", "50", "100"], USDC: ["10", "50", "100"], USDe: ["10", "50", "100"], USDT: ["10", "50", "100"], xETH: ["0.005", "0.02", "0.05"], xBTC: ["0.0001", "0.0005", "0.001"], xSOL: ["0.1", "0.5", "1"] };
/** Left untouched when paying with OKB, so there is always some for network fees. */
const GAS_RESERVE = parseEther("0.001");

export function TradePanel({ t, startSide, startAmount }: { t: Token; startSide: Side; startAmount: string }) {
  const tr = useT();
  const { address, signIn, send } = useWallet();
  const quote = quoteOf(t.quote);
  const wrapped = t.quote === "WOKB";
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
    const tokens = () => readContract(side === "sell" ? t.address : quote.address, erc20Abi, "balanceOf", [address as Address]);
    const okb = () => rpc("eth_getBalance", [address, "latest"]).then((r) => { const wei = BigInt(r.result as string); return wei > GAS_RESERVE ? wei - GAS_RESERVE : 0n; });
    // OKB and WOKB are worth the same and a shortfall is wrapped on the way, so a buyer can spend both.
    const read = side === "buy" && isNative(quote) ? okb() : side === "buy" && wrapped ? Promise.all([tokens(), okb()]).then(([a, b]) => a + b) : tokens();
    read.then((wei) => live && setHeld({ key, wei }), () => {});
    return () => { live = false; };
  }, [address, side, t.address, quote, wrapped, key, round]);

  const valid = /^\d{1,15}(\.\d{1,18})?$/.test(value) && Number(value) > 0;
  const { data, error, loading } = useLive<Quote>(valid ? `/api/v1/quote?token=${t.address}&side=${side}&amount=${value}` : null, null, 15_000);
  const [pay, get] = side === "buy" ? [wrapped ? "OKB" : t.quote, `$${t.symbol}`] : [`$${t.symbol}`, t.quote];
  const [payDecimals, getDecimals] = side === "buy" ? [quote.decimals, 18] : [18, quote.decimals];
  const wei = held?.key === key ? held.wei : null;
  const over = (v: string) => wei !== null && parseUnits(v, payDecimals) > wei;
  const short = valid && over(value);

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
          {wei > 0n && <span className="flex gap-3">{[50n, 100n].map((p) => <button key={p} className="link" disabled={busy} onClick={() => setText(formatUnits((wei * p) / 100n, payDecimals))}>{tr(p === 100n ? "All" : "Half")}</button>)}</span>}
        </p>
      )}
      {side === "buy" && <div role="group" aria-label={tr("Quick amounts")} className="mt-2.5 grid grid-cols-3 gap-2">{SIZES[t.quote].map((v) => <button key={v} disabled={busy || over(v)} aria-pressed={text === v} onClick={() => setText(v)} className={`rounded-[3px] border py-1.5 font-mono text-xs disabled:opacity-40 ${text === v ? "border-acid text-acid" : "border-line text-muted enabled:hover:border-muted enabled:hover:text-fg"}`}>{v} {pay}</button>)}</div>}
      {short && <p role="alert" className="mt-2.5 text-xs text-down">{tr(`Not enough ${pay} in this wallet.`)}</p>}
      <div className="mt-4 flex items-baseline justify-between gap-3" aria-live="polite"><span className="eyebrow">{tr("You get")}</span><b className="truncate font-mono text-sm">{tr(value && !valid ? "Enter a number" : error || (loading ? "Pricing…" : data ? `${fmt(Number(data.amountOut))} ${get}` : `0 ${get}`))}</b></div>
      <div className="mt-4 flex items-center justify-between gap-3"><span className="eyebrow">{tr("Max slippage")}</span><Tabs label="Max slippage" value={slippage} onChange={setSlippage} options={[["1", "1%"], ["3", "3%"], ["5", "5%"], ["10", "10%"]]} /></div>
      {address ? <button onClick={go} disabled={busy || short || !valid || text !== value || !data} className="btn btn-main mt-4 w-full">{tr(busy ? "Working…" : `${side === "buy" ? "Buy" : "Sell"} $${t.symbol}`)}</button> : <button onClick={signIn} className="btn btn-main mt-4 w-full">{tr("Sign in to trade")}</button>}
      {note && <p role="status" className="mt-3 break-words text-sm">{tr(note.text)} {note.tx && <a className="link" href={`${CHAIN.explorer}/tx/${note.tx}`} target="_blank" rel="noreferrer">{tr("View transaction")}</a>}</p>}
      <p className="mt-3 text-xs leading-relaxed text-muted">{tr(`Includes the ${t.feePct}% fee.`)}{wrapped && side === "buy" && ` ${tr("Your OKB is wrapped into WOKB first, as an extra step in your wallet.")}`} {tr("Swaps go through Uniswap; if the price moves past your slippage, the trade cancels.")}</p>
    </section>
  );
}
