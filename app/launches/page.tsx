import type { Metadata } from "next";
import { Launches } from "@/components/Launches";
import { listTokens } from "@/lib/market";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Discover tokens" };

export default async function Page() {
  return <Launches initial={await listTokens("latest", 40).catch(() => null)} />;
}
