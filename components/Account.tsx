"use client";
import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { balances } from "@/lib/chain";
import { BINK_TOKEN, CLUB_MIN } from "@/lib/config";
import { amount, count, usd } from "@/lib/format";
import type { Fees } from "@/lib/market";
import type { Token, TokenDetail, TokenList } from "@/lib/types";
import { getJson, useLive } from "@/lib/useLive";
import { Logo } from "./Logo";
import { Avatar, Empty, Gate, Note, Page, PageHead, Problem, Stats } from "./ui";
import { useWallet } from "./Wallet";

type Holding = { token: Token; amount: number; value: number };

export function Portfolio() {
  const { address } = useWallet();
  const [state, setState] = useState<{ for: string; hype: number; hypeUsd: number; held: Holding[]; unread: number } | { for: string; error: string } | null>(null);

  useEffect(() => {
    if (!address) return;
    let live = true;
    (async () => {
      try {
        const { tokens } = await getJson<TokenList>("/api/v1/token-launches?sort=mcap&limit=100");
        const pair = tokens.find((t) => t.quote === "HYPE");
        const [b, priced] = await Promise.all([
          balances(address, tokens.map((t) => t.address)),
          pair ? getJson<{ token: TokenDetail }>(`/api/v1/tokens/${pair.address}`) : null,
        ]);
        const held = tokens.map((token, i) => ({ token, amount: b.tokens[i] ?? 0, value: (b.tokens[i] ?? 0) * token.priceUsd })).filter((h) => h.amount > 0).sort((x, y) => y.value - x.value);
        if (live) setState({ for: address, hype: b.hype, hypeUsd: priced?.token.quoteUsd ?? 0, held, unread: b.tokens.filter((n) => n === null).length });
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
      {!address ? <Gate title="Sign in to see your wallet" text="Your HYPE and token balances show up here once you connect." /> : !s ? <div className="panel h-40 animate-pulse" /> : "error" in s ? <Problem>{s.error}</Problem> : (
        <>
          <Stats cols={3} items={[["HYPE", amount(s.hype)], ["HYPE value", s.hypeUsd ? usd(s.hype * s.hypeUsd) : "n/a"], ["Token value", usd(s.held.reduce((n, h) => n + h.value, 0))]]} />
          <div className="mt-6 grid gap-2">
            {s.held.map((h) => (
              <Link key={h.token.address} href={`/token/${h.token.address}`} className="panel flex min-w-0 items-center gap-3 p-3 hover:border-muted">
                <Avatar symbol={h.token.symbol} image={h.token.image} size={40} />
                <span className="min-w-0 flex-1 truncate font-semibold">{h.token.name} <span className="font-mono text-xs font-normal text-muted">${h.token.symbol}</span></span>
                <span className="text-right"><b className="font-display">{usd(h.value)}</b><span className="block font-mono text-xs text-muted">{amount(h.amount)}</span></span>
              </Link>
            ))}
            {!s.held.length && <Problem>No holdings among the 100 largest launchpad tokens.</Problem>}
          </div>
          <p className="mt-4 text-xs text-muted">Bink checks HYPE and the 100 largest launchpad tokens. Smaller tokens you hold may not be listed.{s.unread > 0 && ` ${s.unread} could not be read just now.`}</p>
        </>
      )}
    </Page>
  );
}

export function FeesView() {
  const { address } = useWallet();
  const { data, error } = useLive<Fees>(address ? `/api/v1/token-launches/${address}/fees` : null, null, 60_000);
  return (
    <Page>
      <PageHead eyebrow="Creator fees" title="Your earnings">See what the tokens that pay your wallet have earned.</PageHead>
      {!address ? <Gate title="Sign in to see your fees" text="Use the wallet set as fee recipient on your tokens." /> : error && !data ? <Problem>{error}</Problem> : !data ? <div className="panel h-40 animate-pulse" /> : !data.tokens.length ? <Empty title="No creator fees yet" text="No launchpad token names this wallet as its fee recipient." /> : (
        <>
          <Stats cols={3} items={[["Claimable", `${amount(data.claimableHype)} HYPE`], ["Value", usd(data.claimableUsd)], ["Tokens", count(data.tokens.length)]]} />
          <div className="my-6"><Note>This is a live, read only view. Claiming from Bink is not open yet.</Note></div>
          <div className="grid gap-2">{data.tokens.map((t) => <Link key={t.address} href={`/token/${t.address}`} className="panel flex min-w-0 items-center gap-3 p-3 hover:border-muted"><Avatar symbol={t.symbol} image={t.image} size={40} /><span className="truncate font-semibold">{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></span></Link>)}</div>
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
        <p className="mt-3 text-muted">Hold <b className="text-fg">1,000,000 $BINK</b> to join. Launching from Bink will be reserved for members.</p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-[3fr_4fr]">
        <section className="panel p-8">
          <p className="eyebrow">Everyone</p><h2 className="mt-2 text-3xl">Free</h2>
          <ul className="mt-6 grid gap-3 text-muted">
            {["Chat with the agent", "Live market data and quotes", "Wallet and fee tracking"].map((x) => <li key={x} className={line}><Check size={16} />{x}</li>)}
            <li className={`${line} opacity-60`}><Lock size={16} />Launching tokens</li>
          </ul>
        </section>
        <section className="panel raised border-accent! p-8">
          <p className="eyebrow text-acid!">Club</p><h2 className="mt-2 text-3xl">Hold 1M $BINK</h2>
          <ul className="mt-6 grid gap-3">{["Everything in Free", "Token launches, once they open", "Higher limits as features arrive", "Early access to new tools"].map((x) => <li key={x} className={line}><Check size={16} className="text-acid" />{x}</li>)}</ul>
          <ClubStatus />
        </section>
      </div>
      <section className="panel mt-6 p-6"><h2 className="eyebrow font-normal!">How it works</h2><p className="mt-2 text-sm leading-relaxed text-muted">Membership follows the balance of the wallet you sign in with. There is no fee, subscription or deposit: keep the tokens in your own wallet, and fall below the amount to leave.</p></section>
    </div>
  );
}
