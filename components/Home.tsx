"use client";
import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Sort, TokenList } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { CARD_GRID, CardSkeletons, TokenCard } from "./TokenCard";
import { Problem, Tabs } from "./ui";
import { useT } from "./Lang";

const PROMPTS = ["What's trending today?", "Buy 1 OKB of the top token", "Launch Binkpad, ticker BINK", "How much can I claim in fees?"];

export function AskBox() {
  const tr = useT();
  const router = useRouter();
  const [text, setText] = useState("");
  const ask = (q: string) => q.trim() && router.push(`/chat?q=${encodeURIComponent(q.trim())}`);
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="panel raised mt-10 flex items-center gap-4 py-2.5 pl-5 pr-2.5 focus-within:border-accent">
        <span aria-hidden className="font-mono text-acid">$</span>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label={tr("Ask Bink")} placeholder={tr("ask bink anything")} className="min-w-0 flex-1 bg-transparent font-mono outline-none placeholder:text-muted" />
        <button aria-label={tr("Send")} className="btn btn-main size-11 p-0!"><ArrowUp size={18} /></button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {PROMPTS.map((p) => <button key={p} onClick={() => ask(tr(p))} className="chip bg-panel px-3! py-1.5! font-mono">{tr(p)}</button>)}
      </div>
    </>
  );
}

export function Discover({ initial }: { initial: TokenList | null }) {
  const tr = useT();
  const [sort, setSort] = useState<Sort>("latest");
  const { data, error } = useLive<TokenList>(`/api/v1/token-launches?sort=${sort}&limit=8`, initial, 15_000);
  return (
    <section className="mt-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div><h2 className="text-3xl">{tr("Discover")}</h2><p className="mt-1 text-sm text-muted">{tr("Live from the launchpad, updated every few seconds.")}</p></div>
        <Tabs label="Order" value={sort} onChange={setSort} options={[["latest", "Fresh"], ["mcap", "Biggest"]]} />
      </div>
      {error && !data ? <Problem>{error}</Problem> : data && !data.tokens.length ? <Problem>{tr("No tokens here yet.")} <Link href="/launch" className="link text-fg">{tr("Launch the first one")}</Link>{tr(".")}</Problem> : (
        <div className={CARD_GRID}>{data ? data.tokens.map((t) => <TokenCard key={t.address} t={t} />) : <CardSkeletons n={8} />}</div>
      )}
      <p className="mt-6 text-right"><Link href="/launches" className="font-mono text-sm text-acid hover:underline">{tr("All tokens →")}</Link></p>
    </section>
  );
}
