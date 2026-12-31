import { titled } from "@/lib/serverLang";
import { T } from "@/components/Lang";
import { Page, PageHead, Problem, Stats } from "@/components/ui";
import { count, usd } from "@/lib/format";
import { getStats, launches, WINDOW } from "@/lib/market";

export const dynamic = "force-dynamic";
export const generateMetadata = titled("Metrics");

export default async function Metrics() {
  const data = await Promise.all([getStats(), launches()]).catch(() => null);
  if (!data) return <Page><PageHead eyebrow="Metrics" title="Launchpad activity" /><Problem>Market data is unavailable right now. Reload in a moment.</Problem></Page>;
  const [stats, { total, tokens: latest }] = data;
  const top = [...latest].sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0));
  const cap = top.every((t) => t.marketCapUsd !== null) ? top.reduce((n, t) => n + t.marketCapUsd!, 0) : null;

  const hourNow = Math.floor(Date.now() / 3_600_000);
  const oldest = total <= WINDOW ? 0 : Math.min(...latest.map((t) => t.createdAt)) / 3600;
  // Only draw hours the 300 newest launches cover completely.
  const hours = Math.min(14, hourNow - Math.ceil(oldest) + 1);
  const bars = Array.from({ length: Math.max(0, hours) }, (_, i) => {
    const hour = hourNow - hours + 1 + i;
    return { label: `${String(hour % 24).padStart(2, "0")}:00`, n: latest.filter((t) => Math.floor(t.createdAt / 3600) === hour).length };
  });
  const peak = Math.max(1, ...bars.map((b) => b.n));
  const wallets = new Set(top.map((t) => t.creator)).size;

  return (
    <Page>
      <PageHead eyebrow="Metrics" title="Launchpad activity">Read live from the Bink contract on X Layer. Rankings cover the 300 newest launches.</PageHead>
      <Stats items={[
        ["Tokens launched", count(stats.total)],
        ["Average market cap", top.length && cap !== null ? usd(cap / top.length) : "n/a"],
        ["Launched last hour", count(latest.filter((t) => t.createdAt > Date.now() / 1000 - 3600).length)],
        ["OKB price", usd(stats.okbUsd)],
        ["Combined market cap", usd(cap)],
        ["Largest token", top[0] ? `$${top[0].symbol}` : "n/a"],
        ["Creators", count(wallets)],
        ["Launched last 24h", count(stats.today)],
      ]} />
      {total > 0 && bars.length > 1 && (
        <section className="panel mt-6 p-5">
          <h2 className="eyebrow font-normal!"><T>Launches per hour, UTC</T></h2>
          <ol className="mt-6 flex h-52 items-end gap-1.5">
            {bars.map((b) => (
              <li key={b.label} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
                <span className="mb-1 font-mono text-[0.65rem] text-muted">{b.n}</span>
                <span className="rounded-t-[3px] bg-accent" style={{ height: `${(b.n / peak) * 78}%` }} />
                <span className="mt-2 truncate font-mono text-[0.6rem] text-muted">{b.label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-muted"><T>The last bar is the current hour, still in progress.</T></p>
        </section>
      )}
    </Page>
  );
}
