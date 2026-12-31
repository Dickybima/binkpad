import type { Metadata } from "next";
import { Leaderboard } from "@/components/Leaderboard";
import { deep } from "@/lib/market";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leaderboard" };
export default async function Page() { return <Leaderboard tokens={await deep("mcap").catch(() => null)} />; }
