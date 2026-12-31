import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { TokenView } from "@/components/TokenView";
import { Page, Problem } from "@/components/ui";
import { isAddress } from "@/lib/format";
import { getToken, MarketError } from "@/lib/market";

type Props = { params: Promise<{ address: string }> };

const load = cache(async (address: string) => {
  if (!isAddress(address)) return null;
  try {
    return await getToken(address);
  } catch (e) {
    if (e instanceof MarketError && e.status === 404) return null;
    return e instanceof MarketError ? "down" : Promise.reject(e);
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).address);
  return d && d !== "down" ? { title: `${d.token.name} ($${d.token.symbol})` } : { title: "Token" };
}

export default async function TokenPage({ params }: Props) {
  const data = await load((await params).address);
  if (!data) notFound();
  if (data === "down") return <Page><Problem>Market data is unavailable right now. Reload in a moment.</Problem></Page>;
  return <TokenView initial={data} />;
}
