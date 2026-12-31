import type { Metadata } from "next";
import { Deploy } from "@/components/Deploy";
export const metadata: Metadata = { title: "Deploy the launchpad", robots: { index: false } };
export default function Page() { return <Deploy />; }
