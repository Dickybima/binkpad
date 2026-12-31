import type { Metadata } from "next";
import { Page, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Terms of Service" };
export default function Terms() {
  return <Page><PageHead eyebrow="Legal" title="Terms of Service" /><div className="docs max-w-3xl">
    <section><h2>What Bink is</h2><p>Bink is an interface that displays public blockchain and market data. It does not hold funds, execute trades or issue the tokens it lists.</p></section>
    <section><h2>No advice</h2><p>Nothing here is financial, legal or tax advice. Tokens are volatile and can lose all their value. Decisions you make with this information are your own.</p></section>
    <section><h2>Listed tokens</h2><p>Tokens are created by third parties. Names, logos, descriptions and links come from their creators and are not checked by Bink.</p></section>
    <section><h2>Accuracy and availability</h2><p>Prices, quotes and balances come from outside services and may be late, wrong or missing. Bink is provided as is, without warranties.</p></section>
    <section><h2>Fair use</h2><p>Do not use Bink to break the law, disrupt the service or mislead other people.</p></section>
  </div></Page>;
}
