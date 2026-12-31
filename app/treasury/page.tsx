import type { Metadata } from "next";
import { TreasuryView } from "@/components/Treasury";
export const metadata: Metadata = { title: "Treasury", robots: { index: false } };
export default function Page() { return <TreasuryView />; }
