import type { Metadata } from "next";
import { FeesView } from "@/components/Account";
export const metadata: Metadata = { title: "Creator fees" };
export default function Page() { return <FeesView />; }
