"use client";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { count } from "@/lib/format";
import type { Sort, TokenList } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { CARD_GRID, CardSkeletons, TokenCard } from "./TokenCard";
import { Page, PageHead, Problem, Tabs } from "./ui";

const SIZE = 40;

export function Launches({ initial }: { initial: TokenList | null }) {
  const [sort, setSort] = useState<Sort>("latest");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const total = initial?.total;

  useEffect(() => {
    const timer = setTimeout(() => { setQ(text.trim()); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = new URLSearchParams({ sort, limit: String(SIZE), offset: String(page * SIZE) });
  if (q) query.set("q", q);
  const { data, error } = useLive<TokenList>(`/api/v1/token-launches?${query}`, initial, 15_000);
  // The market API serves offsets up to 200.
  const more = data && (page + 1) * SIZE < data.total && (page + 1) * SIZE <= 200;

  return (
    <Page>
      <PageHead eyebrow="Discover" title="Every token on the launchpad" aside={
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search tokens</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={64} placeholder="Search name, $ticker or address" className="field pl-9!" />
        </label>
      }>{total ? `${count(total)} tokens, priced live from Elysium.` : "Priced live from Elysium."}</PageHead>
      <Tabs label="Order" value={sort} onChange={(s) => { setSort(s); setPage(0); }} options={[["latest", "Latest"], ["mcap", "Market cap"], ["graduating", "Graduating"], ["graduated", "Graduated"]]} />
      <div className="mt-6">
        {error && !data ? <Problem>{error}</Problem> : data && !data.tokens.length ? <Problem>No tokens match. Try a different name or paste the contract address.</Problem> : (
          <div className={CARD_GRID}>{data ? data.tokens.map((t) => <TokenCard key={t.address} t={t} />) : <CardSkeletons n={12} />}</div>
        )}
      </div>
      {(page > 0 || more) && (
        <div className="mt-8 flex items-center justify-center gap-4">
          <button className="btn btn-line" disabled={!page} onClick={() => { setPage(page - 1); scrollTo(0, 0); }}>Previous</button>
          <span className="font-mono text-xs text-muted">Page {page + 1}</span>
          <button className="btn btn-line" disabled={!more} onClick={() => { setPage(page + 1); scrollTo(0, 0); }}>Next</button>
        </div>
      )}
    </Page>
  );
}
