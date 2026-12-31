import type { NextRequest } from "next/server";
import { respond } from "@/lib/http";
import { listTokens, MarketError, MAX_OFFSET } from "@/lib/market";
import type { Sort } from "@/lib/types";

const SORTS = ["latest", "mcap", "graduating", "graduated"];

export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  return respond(async () => {
    const sort = p.get("sort") ?? "latest";
    const limit = Number(p.get("limit") ?? 50);
    const offset = Number(p.get("offset") ?? 0);
    if (!SORTS.includes(sort)) throw new MarketError(`sort must be one of ${SORTS.join(", ")}.`, 400);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new MarketError("limit must be 1 to 100.", 400);
    if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) throw new MarketError(`offset must be 0 to ${MAX_OFFSET}.`, 400);
    return listTokens(sort as Sort, limit, offset, (p.get("q") ?? "").trim().slice(0, 64));
  });
}
