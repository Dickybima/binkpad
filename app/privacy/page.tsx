import type { Metadata } from "next";
import { Page, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Privacy Policy" };
export default function Privacy() {
  return <Page><PageHead eyebrow="Legal" title="Privacy Policy" /><div className="docs max-w-3xl">
    <section><h2>What Bink stores</h2><p>Bink has no user database and sets no tracking cookies. Your browser remembers which wallet you used last, and forgets it when you sign out. Sign in is run by <a href="https://www.privy.io" className="link" target="_blank" rel="noreferrer">Privy</a>. If you use your email, Privy keeps that email and the wallet it made for you, under its own policy.</p></section>
    <section><h2>What leaves your browser</h2><ul><li>Privy loads on every page, so it receives your IP address and basic browser details. Connecting a phone wallet by code also uses WalletConnect.</li><li>Your wallet address goes to the X Layer network to read balances and send the transactions you approve, and to our server when you view creator fees.</li><li>Chat messages go to our server to be answered. They are not saved.</li><li>Whatever you put in a launch, including the logo and links, is written to a public blockchain and can never be removed.</li></ul></section>
    <section><h2>Hosting</h2><p>Our hosting provider may keep standard request logs for security and reliability.</p></section>
  </div></Page>;
}
