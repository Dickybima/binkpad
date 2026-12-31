import { respond } from "@/lib/http";
import { getFeed } from "@/lib/market";

export const dynamic = "force-dynamic";
export const GET = () => respond(getFeed);
