import { getBurns } from "@/lib/burns";
import { respond } from "@/lib/http";
import { MarketError } from "@/lib/market";

export const dynamic = "force-dynamic";
export const GET = () => respond(() => getBurns().catch(() => { throw new MarketError("X Layer did not answer. Try again in a moment.", 503); }));
export const maxDuration = 60;
