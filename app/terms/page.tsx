import type { Metadata } from "next";
import { Page, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Terms of Service" };
export default function Terms() {
  return <Page><PageHead eyebrow="Legal" title="Terms of Service" /><div className="docs max-w-3xl">
    <section><h2>What Bink is</h2><p>Bink is an interface to public contracts on X Layer: its own launchpad and Uniswap v4. You approve every transaction from your own wallet, or from one that Privy makes for you when you sign in by email. Bink does not hold your funds and cannot reverse a transaction.</p></section>
    <section><h2>No advice</h2><p>Nothing here is financial, legal or tax advice. Tokens are volatile and can lose all their value. Decisions you make with this information are your own.</p></section>
    <section><h2>Listed tokens</h2><p>Tokens are created by the people who launch them. Names, logos, descriptions and links come from their creators and are not checked by Bink.</p></section>
    <section><h2>Fees</h2><p>Bink does not charge for launching a token. Each trade pays the fee its creator chose, from 1% to 10%. The creator receives 80% of it and Bink 20%, both in the currency the token is paired with. Network fees are separate.</p></section>
    <section><h2>Smart contract risk</h2><p>The launchpad contract has not had an independent audit. Contracts can contain bugs, and losses may be permanent. Stablecoins and wrapped assets used as pairs are run by their issuers, who can freeze them.</p></section>
    <section><h2>Accuracy and availability</h2><p>Prices, quotes and balances come from outside services and may be late, wrong or missing. Bink is provided as is, without warranties.</p></section>
    <section><h2>Fair use</h2><p>Do not use Bink to break the law, disrupt the service or mislead other people.</p></section>
  </div></Page>;
}
