import { respond } from "@/lib/http";
import { getTreasury } from "@/lib/market";

export const dynamic = "force-dynamic";
export const GET = () => respond(getTreasury);
