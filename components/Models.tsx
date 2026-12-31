"use client";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { count } from "@/lib/format";
import type { Model } from "@/lib/types";
import { Note, Page, PageHead, Problem, Stats } from "./ui";

const money = (n: number | null) => (n === null ? "n/a" : n === 0 ? "Free" : `$${n < 0.01 ? Number(n.toPrecision(2)) : n.toFixed(2)}`);
const size = (n: number | null) => (!n ? "n/a" : n >= 1e6 ? `${Number((n / 1e6).toFixed(1))}M` : `${Math.round(n / 1000)}K`);
const ORDER = { newest: "Newest", low: "Lowest price", high: "Highest price", context: "Largest context" };

export function Models({ models }: { models: Model[] | null }) {
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("");
  const [order, setOrder] = useState<keyof typeof ORDER>("newest");
  const [vision, setVision] = useState(false);
  const [limit, setLimit] = useState(24);
  const providers = useMemo(() => {
    const n = new Map<string, number>();
    for (const m of models ?? []) n.set(m.provider, (n.get(m.provider) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]);
  }, [models]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const cost = (m: Model) => m.input + m.output;
    return (models ?? [])
      .filter((m) => (!needle || `${m.name} ${m.id} ${m.provider}`.toLowerCase().includes(needle)) && (!provider || m.provider === provider) && (!vision || m.inputs.includes("image")))
      .sort((a, b) => order === "low" ? cost(a) - cost(b) : order === "high" ? cost(b) - cost(a) : order === "context" ? b.context - a.context : b.created - a.created);
  }, [models, q, provider, order, vision]);
  const paid = (models ?? []).map((m) => m.input).filter((n) => n > 0);

  return (
    <Page>
      <PageHead eyebrow="LLM Gateway" title="Every frontier model, side by side">Compare models from the major labs by price, context and inputs. One Bink key for all of them is on the way.</PageHead>
      <Note>The gateway itself is not open yet. This catalog and its prices come live from OpenRouter and are for reference.</Note>
      {!models ? <div className="mt-6"><Problem>The model catalog is unavailable right now. Reload in a moment.</Problem></div> : (
        <>
          <div className="mt-6"><Stats cols={3} items={[["Models", count(models.length)], ["Providers", count(providers.length)], ["From", paid.length ? `${money(Math.min(...paid))} / 1M` : "n/a"]]} /></div>
          <div className="panel my-6 p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <label className="relative"><span className="sr-only">Search models</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input type="search" className="field pl-9!" placeholder="Search by name, id or provider" value={q} onChange={(e) => setQ(e.target.value)} /></label>
              <select aria-label="Provider" className="field" value={provider} onChange={(e) => setProvider(e.target.value)}><option value="">All providers</option>{providers.map(([p, n]) => <option key={p} value={p}>{p} ({n})</option>)}</select>
              <select aria-label="Order" className="field" value={order} onChange={(e) => setOrder(e.target.value as keyof typeof ORDER)}>{Object.entries(ORDER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            <div className="mt-3 flex items-center justify-between"><button aria-pressed={vision} onClick={() => setVision(!vision)} className={`chip font-mono ${vision ? "border-acid! text-acid!" : ""}`}>Vision input</button><span className="font-mono text-[0.7rem] text-muted">{list.length} results · USD per 1M tokens</span></div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {list.slice(0, limit).map((m) => (
              <article key={m.id} className="panel min-w-0 p-5">
                <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 break-words font-body! text-base font-semibold!">{m.name}</h2><span className="chip shrink-0 font-mono text-[0.62rem]! uppercase">{m.provider}</span></div>
                <p className="truncate font-mono text-xs text-muted">{m.id}</p>
                <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[0.7rem] text-muted">{m.inputs.map((i) => <span key={i} className="rounded-[3px] bg-accent/20 px-1.5 py-0.5 capitalize text-[#8ea1ff]">{i}</span>)}Context {size(m.context)} · Output {size(m.maxOutput)}</p>
                <dl className="mt-4 grid grid-cols-4 divide-x divide-line rounded-md border border-line bg-panel2 text-center">{([["Input", m.input], ["Output", m.output], ["Cache read", m.cacheRead], ["Cache write", m.cacheWrite]] as [string, number | null][]).map(([k, v]) => <div key={k} className="min-w-0 px-1 py-2.5"><dt className="truncate font-mono text-[0.58rem] uppercase tracking-wider text-muted">{k}</dt><dd className="mt-1 font-mono text-sm">{money(v)}</dd></div>)}</dl>
              </article>
            ))}
          </div>
          {!list.length && <Problem>No models match those filters.</Problem>}
          {list.length > limit && <p className="mt-8 text-center"><button className="btn btn-line" onClick={() => setLimit(limit + 24)}>Show more models</button></p>}
        </>
      )}
    </Page>
  );
}
