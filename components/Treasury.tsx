"use client";
import { useState } from "react";
import { openOkbPair, withdrawTreasury } from "@/lib/actions";
import { CHAIN } from "@/lib/config";
import { amount, short, usd } from "@/lib/format";
import { quoteOf, type QuoteSymbol } from "@/lib/quotes";
import type { Treasury } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { Page, PageHead, Problem, Stats } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

/** Owner tool: moves Bink's 20% out of the launchpad. The contract only ever pays the treasury wallet. */
export function TreasuryView() {
  const tr = useT();
  const { address, send, signIn } = useWallet();
  const [round, setRound] = useState(0);
  const { data, error } = useLive<Treasury>(`/api/v1/treasury?r=${round}`, null, 30_000);
  const [busy, setBusy] = useState<QuoteSymbol | "">("");
  const [note, setNote] = useState("");

  async function withdraw(symbol: QuoteSymbol) {
    setBusy(symbol);
    setNote("Confirm the withdrawal in your wallet");
    try {
      await withdrawTreasury(quoteOf(symbol), send);
      setNote(`${symbol} is in the treasury wallet.`);
      // The server caches chain reads for a few seconds.
      setTimeout(() => setRound((n) => n + 1), 6000);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function open() {
    setBusy("OKB");
    setNote("Confirm in your wallet to open the OKB pair");
    try {
      await openOkbPair(send);
      setNote("The OKB pair is open. New tokens can use it now.");
      setTimeout(() => setRound((n) => n + 1), 6000);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  const isTreasury = Boolean(data) && address.toLowerCase() === data!.address.toLowerCase();
  return (
    <Page>
      <PageHead eyebrow="Owner" title="Treasury">{tr("Bink's 20% of trading fees, paid out whenever a creator claims on this site. Withdraw what is left at any time.")}</PageHead>
      {error && !data ? <Problem>{error}</Problem> : !data ? <div className="panel h-40 animate-pulse" /> : (
        <>
          <Stats cols={3} items={[
            ["Ready to withdraw", usd(data.totalUsd)],
            ["Treasury wallet", <a key="a" href={`${CHAIN.explorer}/address/${data.address}`} target="_blank" rel="noreferrer" title={data.address} className="link">{short(data.address)}</a>],
            ["Your wallet", !address ? "Not signed in" : address.toLowerCase() === data.address.toLowerCase() ? "Is the treasury" : "Another wallet"],
          ]} />
          {!data.okbOpen && (
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-accent/60 bg-accent/10 p-5">
              <div className="min-w-0 flex-1 basis-64"><h2 className="text-lg">{tr("Open the OKB pair")}</h2><p className="mt-1 text-sm text-fg/80">{tr("New tokens will pair with plain OKB instead of WOKB, starting at about 30 OKB. Only the treasury wallet can do this, once, for a little gas.")}</p></div>
              <button onClick={() => (address ? open() : signIn())} disabled={Boolean(busy) || (Boolean(address) && !isTreasury)} className="btn btn-main">{tr(!address ? "Sign in" : isTreasury ? "Open OKB pair" : "Use the treasury wallet")}</button>
            </section>
          )}
          <p role="status" className="my-4 min-h-5 text-sm text-muted">{tr(note)}</p>
          <div className="grid gap-2 md:grid-cols-2">{data.balances.map((b) => (
            <div key={b.quote} className="panel flex min-w-0 items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{amount(b.amount)} {b.quote}</p><p className="font-mono text-xs text-muted">{usd(b.usd)}</p></div>
              <button onClick={() => (address ? withdraw(b.quote) : signIn())} disabled={Boolean(busy) || !b.amount} className="btn btn-main text-xs!">{tr(busy === b.quote ? "Withdrawing…" : "Withdraw")}</button>
            </div>
          ))}</div>
          <p className="mt-4 text-xs text-muted">{tr("Any wallet can press withdraw and pay the gas, but the money always goes to the treasury wallet above.")}</p>
        </>
      )}
    </Page>
  );
}
