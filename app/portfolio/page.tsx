import type { Metadata } from "next";
import { Portfolio } from "@/components/Account";
export const metadata: Metadata = { title: "Wallet" };
export default function Page() { return <Portfolio />; }
