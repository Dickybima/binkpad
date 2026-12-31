import "server-only";
import { isAddress, safeUrl, units } from "./format";
import type { Model, Quote, Socials, Sort, Token, TokenDetail, TokenList, Trade } from "./types";

const API = process.env.MARKET_API_URL || "https://www.kekr.app/api/v1";

/** The upstream API rejects larger offsets. */
export const MAX_OFFSET = 200;

export class MarketError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Upstream JSON is untyped; every field read from it is normalised below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

async function get(path: string, revalidate: number): Promise<Raw> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { next: { revalidate }, signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new MarketError("Market data is unavailable right now.", 503);
  }
  if (res.status === 404) throw new MarketError("Token not found.", 404);
  if (!res.ok) throw new MarketError("Market data is unavailable right now.", 503);
  return res.json();
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

function socials(raw: Raw): Socials {
  const out: Socials = {};
  for (const key of ["twitter", "telegram", "discord", "website", "farcaster"] as const) {
    const url = safeUrl(raw?.[key]);
    if (url) out[key] = url;
  }
  return out;
}

function listed(t: Raw): Token {
  return {
    address: str(t.tokenAddress),
    name: str(t.name),
    symbol: str(t.symbol),
    image: safeUrl(t.image),
    description: str(t.description),
    creator: str(t.creator),
    quote: str(t.quote),
    launchedAt: num(t.launchedAt),
    priceUsd: num(t.priceUsd),
    marketCapUsd: num(t.marketCapUsd),
    progress: num(t.graduationProgress),
    graduated: Boolean(t.graduated),
    feePct: num(t.tradingFeePct),
    socials: socials(t.socials),
  };
}

async function page(sort: "latest" | "mcap" | "graduated", limit: number, offset: number, q: string) {
  const query = new URLSearchParams({ sort, limit: String(limit), offset: String(offset) });
  if (q) query.set("q", q);
  const data = await get(`/token-launches?${query}`, sort === "latest" ? 10 : 30);
  return { total: num(data.total), tokens: (data.launches ?? []).map(listed) } as TokenList;
}

/** Up to 300 tokens in one order: everything the upstream lets us page through. */
export async function deep(sort: "latest" | "mcap"): Promise<Token[]> {
  const pages = await Promise.all([0, 100, 200].map((offset) => page(sort, 100, offset, "")));
  const seen = new Map<string, Token>();
  for (const t of pages.flatMap((p) => p.tokens)) seen.set(t.address, t);
  return [...seen.values()];
}

export async function listTokens(sort: Sort, limit = 50, offset = 0, q = ""): Promise<TokenList> {
  if (sort !== "graduating") return page(sort, limit, offset, q);
  // The upstream "progress" order returns nothing, so rank the largest ungraduated tokens ourselves.
  const needle = q.toLowerCase();
  const all = (await deep("mcap"))
    .filter((t) => !t.graduated && t.progress > 0)
    .filter((t) => !needle || [t.name, t.symbol, t.address].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => b.progress - a.progress);
  return { total: all.length, tokens: all.slice(offset, offset + limit) };
}

export async function getToken(id: string): Promise<{ token: TokenDetail; trades: Trade[] }> {
  const data = await get(`/tokens/${encodeURIComponent(id)}`, 10);
  const t = data.token;
  if (!t) throw new MarketError("Token not found.", 404);
  const decimals = num(t.quoteDecimals) || 18;
  const token: TokenDetail = {
    address: str(t.token),
    name: str(t.name),
    symbol: str(t.symbol),
    image: safeUrl(t.logo),
    description: str(t.description),
    creator: str(t.creator),
    quote: str(t.quoteSymbol),
    launchedAt: num(t.timestamp),
    priceUsd: num(t.priceUsd),
    marketCapUsd: num(t.marketCapUsd),
    progress: num(t.progress),
    graduated: Boolean(t.live?.graduated),
    feePct: num(t.live?.feePips) / 10_000,
    socials: socials(t.socials),
    quoteUsd: num(t.priceEth) > 0 ? num(t.priceUsd) / num(t.priceEth) : 0,
    supply: units(str(t.supply) || "0"),
    holders: num(t.holders),
    volume24hUsd: num(t.volume24hUsd),
    change24h: typeof t.change24h === "number" ? t.change24h : null,
    txHash: str(t.txHash),
  };
  const trades: Trade[] = (data.trades ?? []).map((x: Raw) => ({
    side: x.side === "sell" ? "sell" : "buy",
    trader: str(x.trader),
    quote: units(str(x.quote) || "0", decimals),
    tokens: units(str(x.tokens) || "0"),
    timestamp: num(x.timestamp),
    txHash: str(x.txHash),
  }));
  return { token, trades };
}

export async function getQuote(token: string, side: "buy" | "sell", amount: string): Promise<Quote> {
  const query = new URLSearchParams({ token, side, amount });
  const q = await get(`/quote?${query}`, 5);
  if (!q.amountOut) throw new MarketError("No quote is available for this size.", 503);
  return {
    side,
    amountIn: units(q.amountIn),
    amountOut: units(q.amountOut),
    feePct: num(q.feePips) / 10_000,
  };
}

export async function getStats() {
  const [top, graduated] = await Promise.all([page("mcap", 100, 0, ""), page("graduated", 1, 0, "")]);
  const hypePair = top.tokens.find((t) => t.quote === "HYPE");
  const hypeUsd = hypePair ? (await getToken(hypePair.address)).token.quoteUsd : 0;
  return { total: top.total, graduated: graduated.total, hypeUsd };
}

export type Fees = { claimableHype: number; claimableUsd: number; tokens: { address: string; name: string; symbol: string; image: string; quote: string }[] };

export async function getFees(wallet: string): Promise<Fees> {
  if (!isAddress(wallet)) throw new MarketError("That is not a wallet address.", 400);
  const d = await get(`/token-launches/${wallet}/fees`, 30);
  return {
    claimableHype: units(str(d.claimableEth) || "0"),
    claimableUsd: num(d.claimableUsd),
    tokens: (d.tokens ?? []).map((row: Raw) => ({
      address: str(row.token?.token),
      name: str(row.token?.name),
      symbol: str(row.token?.symbol),
      image: safeUrl(row.token?.logo),
      quote: str(row.token?.quoteSymbol),
    })),
  };
}

export async function getModels(): Promise<Model[]> {
  let res: Response;
  try {
    res = await fetch("https://openrouter.ai/api/v1/models", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new MarketError("The model catalog is unavailable right now.", 503);
  }
  if (!res.ok) throw new MarketError("The model catalog is unavailable right now.", 503);
  const { data } = await res.json();
  const perMillion = (v: unknown) => (v == null || v === "" ? null : num(v) * 1e6);
  return (data as Raw[])
    .filter((m) => num(m.pricing?.prompt) >= 0 && num(m.pricing?.completion) >= 0)
    .map((m) => {
      const [provider, name] = str(m.name).includes(": ") ? str(m.name).split(/: (.+)/) : [str(m.id).split("/")[0], str(m.name)];
      return {
        id: str(m.id),
        name,
        provider,
        inputs: m.architecture?.input_modalities ?? ["text"],
        context: num(m.context_length),
        maxOutput: m.top_provider?.max_completion_tokens ?? null,
        created: num(m.created),
        input: perMillion(m.pricing?.prompt) ?? 0,
        output: perMillion(m.pricing?.completion) ?? 0,
        cacheRead: perMillion(m.pricing?.input_cache_read),
        cacheWrite: perMillion(m.pricing?.input_cache_write),
      };
    });
}
