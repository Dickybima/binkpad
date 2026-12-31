import "server-only";
import { formatEther, parseEther, zeroAddress, type Address } from "viem";
import { LAUNCHPAD } from "./config";
import { isAddress } from "./format";
import { launchpadAbi, progress, SUPPLY } from "./launchpad";
import { memo } from "./memo";
import { decodeMetadata } from "./metadata";
import { ChainError, quoteSwap, readContract, RevertError } from "./rpc";
import type { Fees, Model, Quote, Sort, Token, TokenList, TokenPage, Trade } from "./types";
import { poolId, priceFromSqrt } from "./uniswap";

/** Rankings and search look at this many of the newest launches. */
export const WINDOW = 300;
const CHUNK = 100;
const GECKO = "https://api.geckoterminal.com/api/v2/networks/x-layer";

export class MarketError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Third party JSON is untyped; each field read from it is normalised.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const maybe = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Failures are remembered too, so a rate limited provider is not hammered. */
const json = (url: string, seconds: number) => memo<Raw | null>(url, seconds, async () => {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
});

async function chain<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof RevertError) throw new MarketError("That token was not launched on Bink.", 404);
    if (e instanceof ChainError) throw new MarketError(e.message, 503);
    throw e;
  }
}

export async function okbUsd(): Promise<number | null> {
  const a = maybe((await json("https://api.coingecko.com/api/v3/simple/price?ids=okb&vs_currencies=usd", 60))?.okb?.usd);
  if (a) return a;
  const wokb = "0xe538905cf8410324e03a5a23c1c177a474d59b2b";
  return maybe((await json(`https://api.geckoterminal.com/api/v2/simple/networks/x-layer/token_price/${wokb}`, 60))?.data?.attributes?.token_prices?.[wokb]);
}

type View = { token: Address; creator: Address; feeRecipient: Address; createdAt: bigint; fee: number; sqrtPriceX96: bigint; name: string; symbol: string };

function toToken(v: View, usd: number | null): Token {
  const price = priceFromSqrt(v.sqrtPriceX96);
  const done = progress(price);
  return {
    address: v.token,
    name: v.name,
    symbol: v.symbol,
    image: `/api/logo/${v.token}`,
    creator: v.creator,
    feeRecipient: v.feeRecipient,
    createdAt: Number(v.createdAt),
    feePct: v.fee / 10_000,
    price,
    priceUsd: usd && price * usd,
    marketCapUsd: usd && price * SUPPLY * usd,
    marketCapOkb: price * SUPPLY,
    progress: done,
    graduated: done >= 100,
  };
}

/** The newest launches, up to WINDOW, with live prices. */
export const launches = () => memo("launches", 5, loadLaunches);

async function loadLaunches(): Promise<TokenList> {
  if (!LAUNCHPAD) return { total: 0, tokens: [] };
  const total = Number(await chain(readContract(LAUNCHPAD, launchpadAbi, "count", [])));
  const chunks = Array.from({ length: Math.ceil(Math.min(total, WINDOW) / CHUNK) }, (_, i) => i * CHUNK);
  const [usd, ...pages] = await Promise.all([okbUsd(), ...chunks.map((skip) => chain(readContract(LAUNCHPAD as Address, launchpadAbi, "latest", [BigInt(skip), BigInt(CHUNK)])))]);
  const seen = new Map<string, Token>();
  for (const v of pages.flat()) seen.set(v.token, toToken(v as View, usd));
  return { total, tokens: [...seen.values()] };
}

export async function listTokens(sort: Sort, limit = 50, offset = 0, q = ""): Promise<TokenList> {
  const { total, tokens } = await launches();
  const needle = q.toLowerCase().replace(/^\$/, "");
  let list = needle ? tokens.filter((t) => [t.name, t.symbol, t.address].some((v) => v.toLowerCase().includes(needle))) : tokens;
  if (sort === "mcap") list = [...list].sort((a, b) => b.price - a.price);
  if (sort === "graduated") list = list.filter((t) => t.graduated);
  if (sort === "graduating") list = list.filter((t) => !t.graduated && t.progress > 0).sort((a, b) => b.progress - a.progress);
  return { total: sort === "latest" && !needle ? Math.min(total, WINDOW) : list.length, tokens: list.slice(offset, offset + limit) };
}

export async function metadata(token: Address) {
  if (!LAUNCHPAD) throw new MarketError("That token was not launched on Bink.", 404);
  // Metadata never changes after launch.
  return decodeMetadata(await chain(readContract(LAUNCHPAD, launchpadAbi, "metadataOf", [token], { revalidate: 31_536_000 })));
}

async function findLaunch(id: string): Promise<View> {
  if (!LAUNCHPAD) throw new MarketError("The launchpad is not live yet.", 404);
  let address = id;
  if (!isAddress(id)) {
    const symbol = id.replace(/^\$/, "").toLowerCase();
    // Tickers repeat, so take the most valuable match.
    const hit = (await listTokens("mcap", WINDOW)).tokens.find((t) => t.symbol.toLowerCase() === symbol);
    if (!hit) throw new MarketError("Token not found.", 404);
    address = hit.address;
  }
  return memo(`get:${address.toLowerCase()}`, 3, async () => (await chain(readContract(LAUNCHPAD as Address, launchpadAbi, "get", [address as Address]))) as View);
}

export async function getToken(id: string): Promise<TokenPage> {
  const v = await findLaunch(id);
  const pool = poolId(v.token, v.fee);
  const [usd, meta, info, history] = await Promise.all([okbUsd(), metadata(v.token), json(`${GECKO}/pools/${pool}`, 60), json(`${GECKO}/pools/${pool}/trades`, 30)]);
  const stats = info?.data?.attributes;
  const trades: Trade[] = (history?.data ?? []).map((row: Raw) => {
    const x = row.attributes ?? {};
    const sell = str(x.from_token_address).toLowerCase() === v.token.toLowerCase();
    return {
      side: sell ? "sell" : "buy",
      trader: str(x.tx_from_address),
      okb: num(sell ? x.to_token_amount : x.from_token_amount),
      tokens: num(sell ? x.from_token_amount : x.to_token_amount),
      timestamp: Date.parse(str(x.block_timestamp)) / 1000 || 0,
      txHash: str(x.tx_hash),
    };
  });
  return {
    token: { ...toToken(v, usd), description: meta.description, socials: meta.socials, okbUsd: usd, volume24hUsd: maybe(stats?.volume_usd?.h24), change24h: maybe(stats?.price_change_percentage?.h24) },
    trades,
    tradesReady: Boolean(history),
  };
}

export async function getQuote(token: string, side: "buy" | "sell", amount: string): Promise<Quote> {
  const v = await findLaunch(token);
  const amountIn = parseEther(amount);
  const out = await chain(quoteSwap(v.token, v.fee, side, amountIn));
  return { side, amountIn: formatEther(amountIn), amountOut: formatEther(out), feePct: v.fee / 10_000 };
}

export async function getStats() {
  const [list, usd] = await Promise.all([launches(), okbUsd()]);
  const day = Date.now() / 1000 - 86_400;
  return { total: list.total, today: list.tokens.filter((t) => t.createdAt > day).length, okbUsd: usd };
}

export async function getFees(wallet: string): Promise<Fees> {
  if (!isAddress(wallet) || wallet === zeroAddress) throw new MarketError("That is not a wallet address.", 400);
  const [{ tokens }, usd] = await Promise.all([launches(), okbUsd()]);
  const mine = tokens.filter((t) => t.feeRecipient.toLowerCase() === wallet.toLowerCase());
  const rows = await Promise.all(
    mine.map(async (t) => {
      const [okb, own] = await memo(`claim:${t.address}`, 5, () => chain(readContract(LAUNCHPAD as Address, launchpadAbi, "claimable", [t.address])));
      return { ...t, claimOkb: Number(formatEther(okb)), claimTokens: Number(formatEther(own)) };
    }),
  );
  const totalOkb = rows.reduce((n, r) => n + r.claimOkb, 0);
  return { totalOkb, totalUsd: usd && totalOkb * usd, tokens: rows.sort((a, b) => b.claimOkb - a.claimOkb) };
}

export async function getModels(): Promise<Model[]> {
  const body = await json("https://openrouter.ai/api/v1/models", 3600);
  if (!body) throw new MarketError("The model catalog is unavailable right now.", 503);
  const perMillion = (v: unknown) => { const n = maybe(v); return n === null ? null : n * 1e6; };
  return (body.data as Raw[])
    .filter((m) => num(m.pricing?.prompt) >= 0 && num(m.pricing?.completion) >= 0)
    .map((m) => {
      const [provider, name] = str(m.name).includes(": ") ? str(m.name).split(/: (.+)/) : [str(m.id).split("/")[0], str(m.name)];
      return {
        id: str(m.id), name, provider,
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

