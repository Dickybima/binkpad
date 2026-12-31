import type { Metadata } from "next";
import Link from "next/link";
import { Note, Page, PageHead } from "@/components/ui";
import { OFFICIAL_WALLET } from "@/lib/official";
import { X_URL, CHAIN } from "@/lib/config";
export const metadata: Metadata = { title: "Docs" };

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return <div className="my-5 overflow-x-auto rounded-md border border-line"><table className="w-full min-w-[30rem] text-left text-sm"><thead className="bg-panel"><tr>{head.map((h) => <th key={h} className="eyebrow px-4 py-3 font-normal">{h}</th>)}</tr></thead><tbody className="divide-y divide-line border-t border-line">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-4 py-3 text-fg/85">{c}</td>)}</tr>)}</tbody></table></div>;
}

const SECTIONS: { group: string; id: string; title: string; body: React.ReactNode }[] = [
  { group: "Getting started", id: "intro", title: "Introduction", body: <>
    <p>Bink is a chat first token launchpad on {CHAIN.name}. Every token opens in its own pool, paired with WOKB, USDG, USDC, USDe, USDT, xETH, xBTC or xSOL.</p>
    <Table head={["Page", "What it does today"]} rows={[
      [<Link key="1" href="/chat" className="link">Chat</Link>, "Lists tokens, looks one up, prepares buys, sales and launches."],
      [<Link key="2" href="/launches" className="link">Discover</Link>, "Browse and search tokens launched on Bink."],
      [<Link key="3" href="/trade" className="link">Trade</Link>, "Two tap buys at a fixed size."],
      [<Link key="4" href="/portfolio" className="link">Wallet</Link>, "OKB and token balances for a connected wallet."],
      [<Link key="5" href="/fees" className="link">Creator fees</Link>, "See and claim what your tokens earned."],
    ]} />
    <Note>Autopilot is coming soon.</Note></> },
  { group: "Getting started", id: "wallets", title: "Signing in", body: <>
    <p>Connect a wallet such as OKX Wallet, MetaMask or Rabby, or scan a code with the wallet on your phone. Connecting shares your address and nothing else. If you have no wallet, sign in with your email and Privy, the service that runs sign in, makes one for you. You can export its private key from the <Link href="/portfolio" className="link">wallet page</Link> at any time. Each transaction is checked against the chain first, then shown in your wallet for approval. Signing out makes Bink forget the wallet.</p>
    <Table head={["Setting", "Value"]} rows={[["Network", CHAIN.name], ["Chain ID", String(CHAIN.id)], ["Gas token", CHAIN.gas], ["RPC", <code key="r">{CHAIN.rpc}</code>]]} /></> },
  { group: "Using Bink", id: "agent", title: "The agent", body: <>
    <p>The agent recognises a fixed set of requests and answers them from market data. It never sends a transaction itself. It is not a language model, so it will say so when a question is outside its range.</p>
    <Table head={["Request", "Example"]} rows={[["Lists", "“Show the newest tokens”"], ["Research", "“How is $BINK doing?”"], ["Trades", "“Buy $20 of $BINK”, “Sell my $BINK”"], ["Launch prep", "“Launch Binkpad, ticker BINK”"], ["Fees", "“How much can I claim in fees?”"]]} />
    <p>Tickers are not unique. Compare the contract address before you act on any answer.</p></> },
  { group: "Using Bink", id: "tokens", title: "Tokens and pools", body: <>
    <p>The full supply of one billion tokens goes into a Uniswap v4 pool at launch, at an opening value of about 30 WOKB. Other pairs open at a fixed amount that was worth about the same, $2,700, when the launchpad was set up. There is no bonding curve and nothing to graduate from: the token trades on Uniswap from its first second, and neither the pool nor the address ever changes. GeckoTerminal usually lists a new pool within a few minutes.</p>
    <p>Launching costs nothing but network gas, paid in {CHAIN.gas}. Bink earns only from trading. Every trade pays a fee between 1% and 10%, fixed at launch. The creator gets 80% and Bink 20%. Buys and sells both pay it in the currency the token is paired with, so nobody is ever paid in the token. Fees build up in the launchpad until someone claims, and one claim on this site pays both sides. Quotes already include it.</p>
    <p>The launchpad is the Uniswap v4 hook of every pool. It charges the fee on each swap and does nothing else: it cannot block a trade or change the rate.</p></> },
  { group: "Reference", id: "security", title: "Security", body: <ul>
    <li>The official $BINK is only ever launched by <code className="break-all">{OFFICIAL_WALLET}</code>, and Bink marks it as official. A token with the same name from any other wallet is not ours. News comes from <a href={X_URL} className="link" target="_blank" rel="noreferrer">@binkpad_fun</a> only.</li>
    <li>Launch liquidity belongs to the launchpad contract, which has no function to withdraw it.</li>
    <li>Launched tokens have no owner, no minting, no pause and no transfer tax.</li>
    <li>Bink never holds your keys. Approvals for a sale cover only the amount you sell.</li>
    <li>The launchpad contract has not had an independent audit. Only risk what you can lose.</li>
    <li>Anyone can launch a token under any name. A listing here is not an endorsement.</li></ul> },
];

export default function Docs() {
  const groups = [...new Set(SECTIONS.map((s) => s.group))];
  return (
    <Page>
      <PageHead eyebrow="Documentation" title="How Bink works">What you can do today, how the launchpad prices tokens, and how your wallet stays in control.</PageHead>
      <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden self-start lg:sticky lg:top-8 lg:block">{groups.map((g) => <div key={g} className="mb-5"><p className="eyebrow mb-2">{g}</p>{SECTIONS.filter((s) => s.group === g).map((s) => <a key={s.id} href={`#${s.id}`} className="block rounded-md px-3 py-1.5 text-sm text-muted hover:bg-panel2 hover:text-fg">{s.title}</a>)}</div>)}</nav>
        <div className="docs min-w-0 max-w-3xl">{SECTIONS.map((s) => <section key={s.id}><h2 id={s.id}>{s.title}</h2>{s.body}</section>)}</div>
      </div>
    </Page>
  );
}
