import { titled } from "@/lib/serverLang";
import { Trade } from "@/components/Trade";

export const generateMetadata = titled("Trade");
export default function Page() { return <Trade />; }
