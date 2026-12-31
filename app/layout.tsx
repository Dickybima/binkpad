import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter-tight";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/700.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/Wallet";
import { SITE_URL } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" },
  openGraph: { siteName: "Bink", type: "website", url: "./" },
  title: { default: "Bink: ask, trade, launch", template: "%s · Bink" },
  description: "Bink is an onchain agent and token launchpad on X Layer. Research, trade and launch tokens by chatting.",
  twitter: { card: "summary", site: "@binkpad_fun" },
};
export const viewport: Viewport = { themeColor: "#0b0b0d", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><WalletProvider><Shell>{children}</Shell></WalletProvider></body>
    </html>
  );
}
