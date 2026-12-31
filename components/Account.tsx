"use client";
import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { collectFees } from "@/lib/actions";
import { balances } from "@/lib/chain";
import { BINK_TOKEN, CLUB_MIN } from "@/lib/config";
import { amount, count, usd } from "@/lib/format";
import type { Fees, Token, TokenList } from "@/lib/types";
import { QUOTES, quoteOf } from "@/lib/quotes";
import { getJson, useLive } from "@/lib/useLive";
import { Logo } from "./Logo";
import { Avatar, Empty, Gate, Page, PageHead, Problem, Stats } from "./ui";
import { useWallet } from "./Wallet";

const STABLES = QUOTES.filter((q) => q.stable);
type Holding = { token: Token; amount: number; value: number };

export function Portfolio() {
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
            {!s.held.length && <Problem>None of the 100 largest Bink tokens are in this wallet.</Problem>}
          </div>
          <p className="mt-4 text-xs text-muted">Bink checks OKB, WOKB, four stablecoins and the 100 largest Bink tokens. Smaller tokens you hold may not be listed.{s.unread > 0 && ` ${s.unread} could not be read just now.`}</p>
        </>
      )}
    </Page>
  );
}

export function FeesView() {
  const { address, send } = useWallet();
  const [round, setRound] = useState(0);
  const { data, error } = useLive<Fees>(address ? `/api/v1/token-launches/${address}/fees?r=${round}` : null, null, 60_000);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function claim(t: Token) {
    setBusy(t.address);
    setNote("Confirm the claim in your wallet");
    try {
      await collectFees(t.address, send);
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
      <PageHead eyebrow="Creator fees" title="Your earnings">Tokens that pay your wallet, and what is waiting to be claimed.</PageHead>
      {!address ? <Gate title="Sign in to see your fees" text="Use the wallet set as fee recipient on your tokens." /> : error && !data ? <Problem>{error}</Problem> : !data ? <div className="panel h-40 animate-pulse" /> : !data.tokens.length ? <Empty title="No creator fees yet" text="None of the 300 newest launches names this wallet as its fee recipient." /> : (
        <>
          <Stats cols={3} items={[["Claimable", usd(data.totalUsd)], ["Paid in", [...new Set(data.tokens.map((t) => t.quote))].join(", ")], ["Tokens", count(data.tokens.length)]]} />
          <p role="status" className="my-4 min-h-5 text-sm text-muted">{note}</p>
          <div className="grid gap-2">{data.tokens.map((t) => (
            <div key={t.address} className="panel flex min-w-0 items-center gap-3 p-3">
              <Avatar symbol={t.symbol} image={t.image} size={40} />
              <div className="min-w-0 flex-1"><Link href={`/token/${t.address}`} className="block truncate font-semibold hover:underline">{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></Link><p className="truncate font-mono text-xs text-muted">{amount(t.claim)} {t.quote}</p></div>
              <button onClick={() => claim(t)} disabled={Boolean(busy) || !t.claim} className="btn btn-main text-xs!">{busy === t.address ? "Claiming…" : "Claim"}</button>
            </div>
          ))}</div>
          <p className="mt-4 text-xs text-muted">Amounts are your 80% share. Fees are paid in the currency each token is paired with, never in the token itself.</p>
        </>
      )}
    </Page>
  );
}

function ClubStatus() {
  const { address, signIn } = useWallet();
  const [held, setHeld] = useState<{ for: string; n: number | null } | null>(null);
  useEffect(() => {
    if (!address || !BINK_TOKEN) return;
    let live = true;
    balances(address, [BINK_TOKEN]).then((b) => live && setHeld({ for: address, n: b.tokens[0] }), () => live && setHeld({ for: address, n: null }));
    return () => { live = false; };
  }, [address]);
  const mine = held?.for === address ? held : null;
  const text = !BINK_TOKEN ? "$BINK has not launched yet. Any token using the name today is not ours."
    : !address ? "Sign in to check your wallet."
    : !mine ? "Checking your balance…"
    : mine.n === null ? "The network did not answer. Reload to try again."
    : mine.n >= CLUB_MIN ? `You are in, holding ${amount(mine.n)} $BINK.`
    : `You hold ${amount(mine.n)} $BINK. ${amount(CLUB_MIN - mine.n)} more to join.`;
  return <div className="mt-8 flex items-center justify-between gap-4 rounded-md border border-line bg-panel2 p-4"><p className="text-sm text-muted">{text}</p>{BINK_TOKEN && !address && <button onClick={signIn} className="btn btn-main">Sign in</button>}</div>;
}

export function Club() {
  const line = "flex items-center gap-3 text-sm";
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-12">
      <div className="mx-auto max-w-xl text-center">
        <Logo size={46} className="mx-auto" />
        <h1 className="mt-5 text-4xl sm:text-5xl">Bink Club</h1>
        <p className="mt-3 text-muted">Hold <b className="text-fg">1,000,000 $BINK</b> to join. Members get new tools first.</p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-[3fr_4fr]">
        <section className="panel p-8">
          <p className="eyebrow">Everyone</p><h2 className="mt-2 text-3xl">Free</h2>
          <ul className="mt-6 grid gap-3 text-muted">
            {["Chat with the agent", "Buy, sell and launch tokens", "Wallet and creator fees"].map((x) => <li key={x} className={line}><Check size={16} />{x}</li>)}
            <li className={`${line} opacity-60`}><Lock size={16} />Early access</li>
          </ul>
        </section>
        <section className="panel raised border-accent! p-8">
          <p className="eyebrow text-acid!">Club</p><h2 className="mt-2 text-3xl">Hold 1M $BINK</h2>
          <ul className="mt-6 grid gap-3">{["Everything in Free", "Higher limits as features arrive", "Early access to new tools"].map((x) => <li key={x} className={line}><Check size={16} className="text-acid" />{x}</li>)}</ul>
          <ClubStatus />
        </section>
      </div>
      <section className="panel mt-6 p-6"><h2 className="eyebrow font-normal!">How it works</h2><p className="mt-2 text-sm leading-relaxed text-muted">Membership follows the balance of the wallet you sign in with. There is no fee, subscription or deposit: keep the tokens in your own wallet, and fall below the amount to leave.</p></section>
    </div>
  );
}
