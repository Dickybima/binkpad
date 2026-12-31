import Link from "next/link";
import { AskBox, Discover } from "@/components/Home";
import { Logo } from "@/components/Logo";
import { Avatar, Stats } from "@/components/ui";
import { count, usd } from "@/lib/format";
import { getStats, listTokens } from "@/lib/market";

export const dynamic = "force-dynamic";

const STEPS = [
  ["Describe it", "Tell the agent a name and a ticker, or open the launch form and fill it in yourself."],
  ["It goes live", "The full one billion supply opens in its own Uniswap v4 pool. That liquidity is locked for good, with no presale."],
  ["The market moves", "Each buy and sell carries a trading fee, and 80% of it goes to the wallet you picked, in the currency you paired with."],
  ["It keeps going", "There is no bonding curve and no migration. It trades on Uniswap from the first second, in one pool that never changes."],
];
const FACTS = [["Supply", "1,000,000,000"], ["Trading fee", "1% to 10%, you pick"], ["Liquidity", "Locked for good"], ["Paired with", "WOKB, dollars, BTC, ETH, SOL"]];

export default async function Home() {
  const [stats, top, fresh] = await Promise.all([
    getStats().catch(() => null),
    listTokens("mcap", 20).catch(() => null),
    listTokens("latest", 8).catch(() => null),
  ]);
  return (
    <>
      <section className="grid-dots">
        <div className="mx-auto flex max-w-[74rem] items-start justify-between gap-8 px-4 py-12 sm:px-8 sm:py-20">
          <div className="w-full max-w-3xl">
            <h1 className="text-4xl sm:text-6xl sm:leading-[1.08]">
              Ask to trade.<br />
              <span className="inline-block bg-acid px-2 pb-1 text-bg">Say it to launch.</span>
            </h1>
            <p className="mt-5 max-w-xl text-muted sm:text-lg sm:leading-7">Bink is an onchain agent that digs into tokens, prices your trades and launches tokens on Uniswap v4, all from one message.</p>
            <AskBox />
            <div className="mt-10">
              <Stats cols={3} items={[["Tokens", stats ? count(stats.total) : "n/a"], ["Today", stats ? count(stats.today) : "n/a"], ["OKB", usd(stats?.okbUsd ?? null)]]} />
            </div>
          </div>
          <Logo size={128} className="mt-3 hidden shrink-0 xl:block" />
        </div>
      </section>

      {top && top.tokens.length > 7 && (
        <div className="overflow-hidden border-y border-line bg-panel">
          <div className="marquee flex w-max">
            {[0, 1].map((copy) => (
              <div key={copy} aria-hidden={copy === 1} className="flex">
                {top.tokens.map((t) => (
                  <Link key={t.address} href={`/token/${t.address}`} tabIndex={copy ? -1 : undefined} className="flex h-11 items-center gap-2 px-5 font-mono text-xs hover:bg-panel2">
                    <Avatar symbol={t.symbol} image={t.image} size={18} /><b>${t.symbol}</b><span className="text-muted">{usd(t.marketCapUsd)}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[74rem] px-4 pb-16 sm:px-8">
        <Discover initial={fresh} />

        <section className="mt-24">
          <h2 className="eyebrow font-normal!">How a launch works</h2>
          <ol className="mt-3 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="bg-panel p-6">
                <span className="font-mono text-sm text-acid">0{i + 1}</span>
                <h3 className="mt-3 text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {FACTS.map(([k, v]) => (
              <div key={k} className="panel p-5"><dt className="eyebrow">{k}</dt><dd className="mt-1.5 font-display text-lg font-bold">{v}</dd></div>
            ))}
          </dl>
        </section>

        <section className="panel raised mt-16 flex flex-wrap items-center justify-between gap-6 p-8">
          <div>
            <h2 className="text-3xl">Open to everyone. Early for the Club.</h2>
            <p className="mt-2 text-muted">Holding 1,000,000 $BINK will get you new tools before anyone else.</p>
          </div>
          <div className="flex gap-3"><Link href="/chat" className="btn btn-main">Open chat</Link><Link href="/club" className="btn btn-line">See the Club</Link></div>
        </section>
        <p className="mt-10 text-center font-mono text-[0.7rem] text-muted">Tokens are speculative and can lose all their value. Nothing on Bink is financial advice.</p>
      </div>
    </>
  );
}
