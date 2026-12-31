import type { Metadata } from "next";
import { Trade } from "@/components/Trade";

export const metadata: Metadata = { title: "Trade" };
export default function Page() { return <Trade />; }
