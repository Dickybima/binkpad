import type { Metadata } from "next";
import { Models } from "@/components/Models";
import { getModels } from "@/lib/market";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "LLM Gateway" };
export default async function Page() { return <Models models={await getModels().catch(() => null)} />; }
