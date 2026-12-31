import { respond } from "@/lib/http";
import { getStats } from "@/lib/market";

export const dynamic = "force-dynamic";
export const GET = () => respond(getStats);
