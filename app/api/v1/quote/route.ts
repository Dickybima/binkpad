import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/format";
import { respond } from "@/lib/http";
import { getQuote, MarketError } from "@/lib/market";

export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  return respond(async () => {
    const token = p.get("token") ?? "";
    const side = p.get("side") ?? "buy";
    const amount = p.get("amount") ?? "";
    if (!isAddress(token)) throw new MarketError("token must be a contract address.", 400);
    if (side !== "buy" && side !== "sell") throw new MarketError("side must be buy or sell.", 400);
    if (!/^\d{1,15}(\.\d{1,18})?$/.test(amount) || Number(amount) <= 0) throw new MarketError("amount must be a positive number.", 400);
    return getQuote(token, side, amount);
  });
}
