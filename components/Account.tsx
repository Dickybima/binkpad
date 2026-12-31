"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { collectFees } from "@/lib/actions";
import { balances } from "@/lib/chain";
import { amount, count, usd } from "@/lib/format";
import type { Fees, Token, TokenList } from "@/lib/types";
import { QUOTES, quoteOf } from "@/lib/quotes";
import { getJson, useLive } from "@/lib/useLive";
import { Avatar, Empty, Gate, Page, PageHead, Problem, Stats } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

const STABLES = QUOTES.filter((q) => q.stable);
type Holding = { token: Token; amount: number; value: number };

/** Where to send funds, and for wallets made from an email, the way to take them elsewhere. */
function WalletCard() {
  const tr = useT();
  const { address, exportKey } = useWallet();
  const [note, setNote] = useState("");
  const copy = () => navigator.clipboard.writeText(address).then(() => setNote("Address copied."), () => setNote("Could not copy. Select the address instead."));
  return (
    <section className="panel mb-6 p-5">
      <p className="eyebrow">{tr("Your address on X Layer")}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <code className="min-w-0 break-all text-sm">{address}</code>
        <div className="flex gap-2">
          <button onClick={copy} className="btn btn-line text-xs!">{tr("Copy address")}</button>
          {exportKey && <button onClick={() => exportKey().catch(() => setNote("The export window did not open. Sign in again and retry."))} className="btn btn-line text-xs!">{tr("Export private key")}</button>}
        </div>
      </div>
      <p role="status" className="mt-3 text-xs leading-relaxed text-muted">{tr(note || (exportKey ? "Send OKB on X Layer here to start. Privy made this wallet when you signed in by email. Export its key to use it in another wallet, and never share that key with anyone." : "Send OKB on X Layer here to pay for gas and trades."))}</p>
    </section>
  );
}

export function Portfolio() {
  const tr = useT();
  const { address } = useWallet();
  const [state, setState] = useState<{ for: string; okb: number; okbUsd: number | null; stable: number; held: Holding[]; unread: number } | { for: string; error: string } | null>(null);

  useEffect(() => {
    if (!address) return;
    let live = true;
    (async () => {
      try {
        const { tokens } = await getJson<TokenList>("/api/v1/token-launches?sort=mcap&limit=100");
        const [b, rate] = await Promise.all([
          balances(address, [...tokens.map((t) => t.address), ...STABLES.map((q) => q.address), quoteOf("WOKB").address]),
          getJson<{ okbUsd: number | null }>("/api/v1/stats").then((r) => r.okbUsd, () => null),
        ]);
        const held = tokens.map((token, i) => ({ token, amount: b.tokens[i] ?? 0, value: (b.tokens[i] ?? 0) * (token.priceUsd ?? 0) })).filter((h) => h.amount > 0).sort((x, y) => y.value - x.value);
        if (live) setState({ for: address, okb: b.okb + (b.tokens[tokens.length + STABLES.length] ?? 0), okbUsd: rate, held,
          // The batch reader assumes 18 decimals.
          stable: STABLES.reduce((n, q, i) => n + (b.tokens[tokens.length + i] ?? 0) * 10 ** (18 - q.decimals), 0),
          unread: b.tokens.filter((n) => n === null).length });
      } catch (e) {
        if (live) setState({ for: address, error: (e as Error).message });
      }
    })();
    return () => { live = false; };
  }, [address]);

  const s = state?.for === address ? state : null;
  return (
    <Page>
      <PageHead eyebrow="Wallet" title="Your wallet" />
      {address && <WalletCard />}
      {!address ? <Gate title="Sign in to see your wallet" text="Your OKB and token balances show up here once you connect." /> : !s ? <div className="panel h-40 animate-pulse" /> : "error" in s ? <Problem>{s.error}</Problem> : (
        <>
          <Stats items={[["OKB + WOKB", amount(s.okb)], ["OKB value", usd(s.okbUsd && s.okb * s.okbUsd)], ["Stablecoins", usd(s.stable)], ["Token value", usd(s.held.some((h) => h.token.priceUsd === null) ? null : s.held.reduce((n, h) => n + h.value, 0))]]} />
          <div className="mt-6 grid gap-2">
            {s.held.map((h) => (
              <Link key={h.token.address} href={`/token/${h.token.address}`} className="panel flex min-w-0 items-center gap-3 p-3 hover:border-muted">
                <Avatar symbol={h.token.symbol} image={h.token.image} size={40} />
                <span className="min-w-0 flex-1 truncate font-semibold">{h.token.name} <span className="font-mono text-xs font-normal text-muted">${h.token.symbol}</span></span>
                <span className="text-right"><b className="font-display">{usd(h.value)}</b><span className="block font-mono text-xs text-muted">{amount(h.amount)}</span></span>
              </Link>
            ))}
            {!s.held.length && <Problem>{tr("None of the 100 largest Bink tokens are in this wallet.")}</Problem>}
          </div>
          <p className="mt-4 text-xs text-muted">{tr("Bink checks OKB, WOKB, four stablecoins and the 100 largest Bink tokens. Smaller tokens you hold may not be listed.")}{s.unread > 0 && ` ${tr(`${s.unread} could not be read just now.`)}`}</p>
        </>
      )}
    </Page>
  );
}

export function FeesView() {
  const tr = useT();
  const { address, send } = useWallet();
  const [round, setRound] = useState(0);
  const { data, error } = useLive<Fees>(address ? `/api/v1/token-launches/${address}/fees?r=${round}` : null, null, 60_000);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function claim(t: Token) {
    setBusy(t.address);
    setNote("Confirm the claim in your wallet");
    try {
      await collectFees(t.address, quoteOf(t.quote), send);
      setNote(`$${t.symbol} fees are in your wallet.`);
      // The server caches chain reads for a few seconds.
      setTimeout(() => setRound((n) => n + 1), 6000);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Page>
      <PageHead eyebrow="Creator fees" title="Your earnings">{tr("Tokens that pay your wallet, and what is waiting to be claimed.")}</PageHead>
      {!address ? <Gate title="Sign in to see your fees" text="Use the wallet set as fee recipient on your tokens." /> : error && !data ? <Problem>{error}</Problem> : !data ? <div className="panel h-40 animate-pulse" /> : !data.tokens.length ? <Empty title="No creator fees yet" text="None of the 300 newest launches names this wallet as its fee recipient." /> : (
        <>
          <Stats cols={3} items={[["Claimable", usd(data.totalUsd)], ["Paid in", [...new Set(data.tokens.map((t) => t.quote))].join(", ")], ["Tokens", count(data.tokens.length)]]} />
          <p role="status" className="my-4 min-h-5 text-sm text-muted">{tr(note)}</p>
          <div className="grid gap-2">{data.tokens.map((t) => (
            <div key={t.address} className="panel flex min-w-0 items-center gap-3 p-3">
              <Avatar symbol={t.symbol} image={t.image} size={40} />
              <div className="min-w-0 flex-1"><Link href={`/token/${t.address}`} className="block truncate font-semibold hover:underline">{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></Link><p className="truncate font-mono text-xs text-muted">{amount(t.claim)} {t.quote}</p></div>
              <button onClick={() => claim(t)} disabled={Boolean(busy) || !t.claim} className="btn btn-main text-xs!">{tr(busy === t.address ? "Claiming…" : "Claim")}</button>
            </div>
          ))}</div>
          <p className="mt-4 text-xs text-muted">{tr("Amounts are your 80% share. The same transaction sends Bink's 20% to its treasury. Fees are paid in the currency each token is paired with, never in the token itself.")}</p>
        </>
      )}
    </Page>
  );
}
