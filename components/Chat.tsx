"use client";
import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { price, short, usd } from "@/lib/format";
import type { AgentReply } from "@/lib/types";
import { getJson } from "@/lib/useLive";
import { Official } from "./Official";
import { Logo } from "./Logo";
import { TradePanel } from "./TradePanel";
import { Avatar } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

const IDEAS = [
  ["Trending", "What's trending on the launchpad right now?"],
  ["Fresh", "Show me the newest tokens"],
  ["My bags", "What's in my wallet?"],
  ["Launch", "Launch a token called Binkpad, ticker BINK"],
  ["Buy", "Buy 0.5 OKB of the newest token"],
  ["Fees", "How much can I claim in creator fees?"],
];
type Message = { me: true; text: string } | ({ me: false } & AgentReply);

export function Chat({ first }: { first: string }) {
  const tr = useT();
  const { address } = useWallet();
  const [log, setLog] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const send = useCallback(async (prompt: string) => {
    if (!prompt.trim()) return;
    setText("");
    setBusy(true);
    setLog((l) => [...l, { me: true, text: prompt.trim() }]);
    try {
      const reply = await getJson<AgentReply>("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, wallet: address }) });
      setLog((l) => [...l, { me: false, ...reply }]);
    } catch (e) {
      setLog((l) => [...l, { me: false, text: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  }, [address]);

  // A question typed on the home page arrives in the URL. Ask it once, then clean up so a reload does not repeat it.
  useEffect(() => {
    if (!first || started.current) return;
    started.current = true;
    window.history.replaceState(null, "", "/chat");
    void send(first);
  }, [first, send]);

  useEffect(() => {
    if (log.length) end.current?.scrollIntoView({ block: "end" });
  }, [log, busy]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col px-4 lg:min-h-dvh">
      {log.length === 0 && !first ? (
        <div className="mx-auto w-full max-w-2xl flex-1 pb-8 pt-16 text-center sm:pt-24">
          <Logo size={52} className="mx-auto" />
          <h1 className="mt-6 text-3xl sm:text-4xl">{tr("What's the plan today?")}</h1>
          <p className="mt-3 text-sm text-muted">{tr("Look up tokens, price a trade or start a launch. Nothing moves without your wallet.")}</p>
          <div className="mt-8 grid gap-2 sm:grid-cols-2">
            {IDEAS.map(([tag, prompt]) => (
              <button key={tag} onClick={() => send(tr(prompt))} className="panel flex flex-col items-center justify-center gap-2 px-5 py-4 text-sm text-fg/80 hover:border-muted hover:text-fg">
                <span className="rounded-[3px] bg-panel2 px-1.5 py-0.5 font-mono text-[0.65rem] font-bold uppercase tracking-wider text-acid">{tr(tag)}</span>{tr(prompt)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div aria-live="polite" className="flex flex-1 flex-col gap-6 py-10">
          <h1 className="sr-only">{tr("Chat with Bink")}</h1>
          {log.map((m, i) => m.me ? (
            <p key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-md bg-accent px-4 py-2.5 text-[0.95rem] text-bg">{m.text}</p>
          ) : (
            <div key={i} className="flex gap-3">
              <Logo size={28} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-[0.95rem] leading-relaxed">{tr(m.text)}</p>
                {Boolean(m.tokens?.length) && (
                  <div className="mt-3 grid gap-2">
                    {m.tokens!.map((t) => (
                      <Link key={t.address} href={`/token/${t.address}`} className="panel flex min-w-0 items-center gap-3 p-3 hover:border-muted">
                        <Avatar symbol={t.symbol} image={t.image} size={34} />
                        <span className="min-w-0 flex-1 truncate font-semibold"><Official t={t} />{t.name} <span className="font-mono text-xs font-normal text-muted">${t.symbol}</span></span>
                        <span className="text-right"><b className="font-display">{usd(t.marketCapUsd)}</b><span className="block font-mono text-[0.65rem] text-muted">{price(t.priceUsd)}</span></span>
                      </Link>
                    ))}
                  </div>
                )}
                {m.trade && (
                  <div className="mt-3 max-w-md">
                    <Link href={`/token/${m.trade.token.address}`} className="mb-3 flex min-w-0 items-center gap-3 hover:underline">
                      <Avatar symbol={m.trade.token.symbol} image={m.trade.token.image} size={34} />
                      <span className="min-w-0 flex-1 truncate font-semibold"><Official t={m.trade.token} />{m.trade.token.name} <span className="font-mono text-xs font-normal text-muted">${m.trade.token.symbol} · {short(m.trade.token.address)}</span></span>
                    </Link>
                    <TradePanel t={m.trade.token} startSide={m.trade.side} startAmount={m.trade.amount} />
                  </div>
                )}
                {m.link && <Link href={m.link.href} className="btn btn-main mt-3">{tr(m.link.label)}</Link>}
              </div>
            </div>
          ))}
          {busy && <p className="animate-pulse pl-9 font-mono text-sm text-muted">{tr("checking the chain…")}</p>}
          <div ref={end} className="scroll-mb-28" />
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) void send(text); }} className="sticky bottom-0 bg-bg pb-4 pt-2">
        <div className="panel raised flex items-center gap-3 py-2 pl-4 pr-2.5 focus-within:border-accent">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label={tr("Message")} placeholder={tr("Ask Bink anything")} className="min-w-0 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-muted" />
          <button aria-label={tr("Send")} disabled={busy || !text.trim()} className="btn btn-main size-10 p-0!"><ArrowUp size={17} /></button>
        </div>
      </form>
    </div>
  );
}
