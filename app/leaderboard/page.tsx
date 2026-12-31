import { titled } from "@/lib/serverLang";
import { Leaderboard } from "@/components/Leaderboard";
import { listTokens, WINDOW } from "@/lib/market";

export const dynamic = "force-dynamic";
export const generateMetadata = titled("Leaderboard");
export default async function Page() { return <Leaderboard tokens={await listTokens("mcap", WINDOW).then((r) => r.tokens, () => null)} />; }
