import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter-tight";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/700.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/Shell";
import { LangProvider } from "@/components/Lang";
import { WalletProvider } from "@/components/Wallet";
import { SITE_URL } from "@/lib/config";
import { getLang } from "@/lib/serverLang";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" },
  openGraph: { siteName: "Bink", type: "website", url: "./" },
  title: { default: "Bink: ask, trade, launch", template: "%s · Bink" },
  description: "Bink is an onchain agent and token launchpad on X Layer. Research, trade and launch tokens by chatting.",
  twitter: { card: "summary_large_image", site: "@binkpad_fun" },
};
export const viewport: Viewport = { themeColor: "#0b0b0d", viewportFit: "cover" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang === "zh" ? "zh-CN" : "en"}>
      <body><LangProvider initial={lang}><WalletProvider><Shell>{children}</Shell></WalletProvider></LangProvider></body>
    </html>
  );
}
