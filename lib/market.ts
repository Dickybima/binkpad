import "server-only";
import { formatUnits, parseUnits, toHex, zeroAddress, type Address } from "viem";
import { HIDDEN_TOKENS, LAUNCHPAD } from "./config";
import { isAddress } from "./format";
import { launchpadAbi, SUPPLY } from "./launchpad";
import { memo } from "./memo";
import { decodeMetadata } from "./metadata";
import { ALL_QUOTES, NATIVE, quoteAt, quoteOf, QUOTES, type QuoteSymbol } from "./quotes";
import { OFFICIAL_TOKEN } from "./official";
import { ChainError, quoteSwap, readContract, RevertError, rpc } from "./rpc";
import { readSwap, SWAP_TOPIC, type SwapLog } from "./swaps";
import type { FeedTrade, Fees, Quote, Sort, Token, TokenList, TokenPage, Trade, Treasury } from "./types";
import { POOL_MANAGER, poolId, priceFromSqrt } from "./uniswap";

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

type Prices = Partial<Record<QuoteSymbol, number>>;

/** Bridges short outages: both price sources rate limit now and then. */
const lastPrice = new Map<QuoteSymbol, { usd: number; at: number }>();
const PRICE_MAX_AGE = 10 * 60_000;

/** Dollar prices of the pair currencies. Wrapped assets follow the coin they wrap. */
export async function quotePrices(): Promise<Prices> {
  const out: Prices = {};
  for (const q of QUOTES) if (q.stable) out[q.symbol] = 1;
  const coins = await json("https://api.coingecko.com/api/v3/simple/price?ids=okb,ethereum,bitcoin,solana&vs_currencies=usd", 60);
  const wrapped = [["WOKB", "okb"], ["xETH", "ethereum"], ["xBTC", "bitcoin"], ["xSOL", "solana"]] as const;
  const missing = wrapped.some(([, id]) => !maybe(coins?.[id]?.usd));
  const backup = missing ? (await json(`https://api.geckoterminal.com/api/v2/simple/networks/x-layer/token_price/${wrapped.map(([s]) => quoteOf(s).address).join(",")}`, 60))?.data?.attributes?.token_prices : null;
  for (const [symbol, id] of wrapped) {
    const usd = maybe(coins?.[id]?.usd) || maybe(backup?.[quoteOf(symbol).address]);
    if (usd) lastPrice.set(symbol, { usd, at: Date.now() });
    const last = lastPrice.get(symbol);
    if (last && Date.now() - last.at < PRICE_MAX_AGE) out[symbol] = last.usd;
  }
  if (out.WOKB) out.OKB = out.WOKB;
  return out;
}

type View = { token: Address; creator: Address; feeRecipient: Address; createdAt: bigint; fee: number; sqrtPriceX96: bigint; quote: Address; name: string; symbol: string };

function toToken(v: View, prices: Prices): Token {
  const quote = quoteAt(v.quote)!;
  const usd = prices[quote.symbol] ?? null;
  const price = priceFromSqrt(v.sqrtPriceX96) * 10 ** (18 - quote.decimals);
  return {
    address: v.token,
    name: v.name,
    symbol: v.symbol,
    image: `/api/logo/${v.token}`,
    creator: v.creator,
    feeRecipient: v.feeRecipient,
    createdAt: Number(v.createdAt),
    feePct: v.fee / 10_000,
    quote: quote.symbol,
    quoteUsd: usd,
    price,
    priceUsd: usd && price * usd,
    marketCapUsd: usd && price * SUPPLY * usd,
  };
}

/** The newest launches, up to WINDOW, with live prices. */
const allLaunches = () => memo("launches", 5, loadLaunches);

/** The same without the hidden launches, for everything the public browses. */
export async function launches(): Promise<TokenList> {
  const { total, tokens } = await allLaunches();
  const shown = tokens.filter((t) => !HIDDEN_TOKENS.includes(t.address.toLowerCase()));
  return { total: Math.max(0, total - HIDDEN_TOKENS.length), tokens: shown };
}

async function loadLaunches(): Promise<TokenList> {
  if (!LAUNCHPAD) return { total: 0, tokens: [] };
  const total = Number(await chain(readContract(LAUNCHPAD, launchpadAbi, "count", [])));
  const chunks = Array.from({ length: Math.ceil(Math.min(total, WINDOW) / CHUNK) }, (_, i) => i * CHUNK);
  const [usd, ...pages] = await Promise.all([quotePrices(), ...chunks.map((skip) => chain(readContract(LAUNCHPAD as Address, launchpadAbi, "latest", [BigInt(skip), BigInt(CHUNK)])))]);
  const seen = new Map<string, Token>();
  for (const v of pages.flat() as View[]) if (quoteAt(v.quote)) seen.set(v.token, toToken(v, usd));
  return { total, tokens: [...seen.values()] };
}

export async function listTokens(sort: Sort, limit = 50, offset = 0, q = ""): Promise<TokenList> {
  const { total, tokens } = await launches();
  const needle = q.toLowerCase().replace(/^\$/, "");
  let list = needle ? tokens.filter((t) => [t.name, t.symbol, t.address].some((v) => v.toLowerCase().includes(needle))) : tokens;
  if (sort === "mcap") list = [...list].sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || b.price - a.price);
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
    // Tickers repeat: $BINK always means Bink's own token, any other the most valuable one.
    if (symbol === "bink") return findLaunch(OFFICIAL_TOKEN);
    const hits = (await listTokens("mcap", WINDOW)).tokens.filter((t) => t.symbol.toLowerCase() === symbol);
    const hit = hits[0];
    if (!hit) throw new MarketError("Token not found.", 404);
    address = hit.address;
  }
  const view = await memo(`get:${address.toLowerCase()}`, 3, async () => (await chain(readContract(LAUNCHPAD as Address, launchpadAbi, "get", [address as Address]))) as View);
  if (!quoteAt(view.quote)) throw new MarketError("That token uses a pair this site does not support yet.", 404);
  return view;
}

function geckoTrades(history: Raw, token: string): Trade[] {
  return (history?.data ?? []).map((row: Raw) => {
    const x = row.attributes ?? {};
    const sell = str(x.from_token_address).toLowerCase() === token.toLowerCase();
    return {
      side: sell ? "sell" : "buy",
      trader: str(x.tx_from_address),
      quote: num(sell ? x.to_token_amount : x.from_token_amount),
      tokens: num(sell ? x.from_token_amount : x.to_token_amount),
      timestamp: Date.parse(str(x.block_timestamp)) / 1000 || 0,
      txHash: str(x.tx_hash),
    };
  });
}

export async function getToken(id: string): Promise<TokenPage> {
  const v = await findLaunch(id);
  const pool = poolId(LAUNCHPAD as Address, v.quote, v.token);
  const [usd, meta, info, history] = await Promise.all([quotePrices(), metadata(v.token), json(`${GECKO}/pools/${pool}`, 60), json(`${GECKO}/pools/${pool}/trades`, 30)]);
  const stats = info?.data?.attributes;
  const trades = geckoTrades(history, v.token);
  return {
    token: { ...toToken(v, usd), description: meta.description, socials: meta.socials, volume24hUsd: maybe(stats?.volume_usd?.h24), change24h: maybe(stats?.price_change_percentage?.h24) },
    trades,
    tradesReady: Boolean(history),
  };
}

export async function getQuote(token: string, side: "buy" | "sell", amount: string): Promise<Quote> {
  const v = await findLaunch(token);
  const quote = quoteAt(v.quote)!.decimals;
  const [from, to] = side === "buy" ? [quote, 18] : [18, quote];
  const amountIn = parseUnits(amount, from);
  if (!amountIn) throw new MarketError("That amount is too small.", 400);
  const out = await chain(quoteSwap(v.quote, v.token, side, amountIn));
  return { side, amountIn: formatUnits(amountIn, from), amountOut: formatUnits(out, to), feePct: v.fee / 10_000 };
}

export async function getStats() {
  const [list, usd] = await Promise.all([launches(), quotePrices()]);
  const day = Date.now() / 1000 - 86_400;
  return { total: list.total, today: list.tokens.filter((t) => t.createdAt > day).length, okbUsd: usd.OKB ?? null };
}

export async function getFees(wallet: string): Promise<Fees> {
  if (!isAddress(wallet) || wallet === zeroAddress) throw new MarketError("That is not a wallet address.", 400);
  const { tokens } = await allLaunches();
  const mine = tokens.filter((t) => t.feeRecipient.toLowerCase() === wallet.toLowerCase());
  const rows = await Promise.all(
    mine.map(async (t) => {
      const due = await memo(`claim:${t.address}`, 5, () => chain(readContract(LAUNCHPAD as Address, launchpadAbi, "claimable", [t.address])));
      return { ...t, claim: Number(formatUnits(due, quoteOf(t.quote).decimals)) };
    }),
  );
  const value = (r: (typeof rows)[number]) => r.claim * (r.quoteUsd ?? 0);
  const priced = rows.every((r) => r.quoteUsd !== null || !r.claim);
  return { totalUsd: priced ? rows.reduce((n, r) => n + value(r), 0) : null, tokens: rows.sort((a, b) => value(b) - value(a)) };
}


/** Bink's share of trading fees still held by the launchpad, per pair currency. */
/** Whether new tokens can be paired with plain OKB. */
export async function okbOpen(): Promise<boolean> {
  if (!LAUNCHPAD) return false;
  const pad = LAUNCHPAD;
  return (await memo("okb-open", 5, () => chain(readContract(pad, launchpadAbi, "startTick", [NATIVE.address])))) !== 0;
}

export async function getTreasury(): Promise<Treasury> {
  if (!LAUNCHPAD) throw new MarketError("The launchpad is not live yet.", 503);
  const pad = LAUNCHPAD;
  const [state, prices, open] = await Promise.all([
    memo("treasury", 5, () => chain(Promise.all([
      readContract(pad, launchpadAbi, "treasury", []),
      Promise.all(ALL_QUOTES.map((q) => readContract(pad, launchpadAbi, "treasuryBalance", [q.address]))),
    ]))),
    quotePrices(),
    okbOpen(),
  ]);
  const balances = ALL_QUOTES.map((q, i) => {
    const amount = Number(formatUnits(state[1][i], q.decimals));
    const price = prices[q.symbol];
    return { quote: q.symbol, amount, usd: amount === 0 ? 0 : price === undefined ? null : amount * price };
  });
  return { address: state[0], totalUsd: balances.some((b) => b.usd === null) ? null : balances.reduce((n, b) => n + b.usd!, 0), balances, okbOpen: open };
}

const FEED = 24;
/** The public endpoint answers for at most 100 blocks, which is about 100 seconds. */
const LOG_BLOCKS = 99;
/** Trades already seen, so the feed survives gaps in either source. */
const seenTrades = new Map<string, Omit<FeedTrade, "usd" | "token"> & { token: string }>();

/** The latest trades of tokens launched on Bink, and of nothing else on X Layer. */
export const getFeed = () => memo("feed", 4, loadFeed);

async function loadFeed(): Promise<FeedTrade[]> {
  const { tokens } = await launches();
  if (!LAUNCHPAD || !tokens.length) return [];
  const pools = new Map(tokens.map((t) => [poolId(LAUNCHPAD as Address, quoteOf(t.quote).address, t.address).toLowerCase(), t]));
  const remember = (pool: string, t: Token, x: Omit<Trade, "trader">, replace: boolean) => {
    const key = `${x.txHash.toLowerCase()}:${pool}:${x.side}`;
    if (replace || !seenTrades.has(key)) seenTrades.set(key, { token: t.address, side: x.side, quote: x.quote, tokens: x.tokens, timestamp: x.timestamp, txHash: x.txHash });
  };
  await Promise.all([liveSwaps(pools, remember), olderSwaps(pools, remember)]);

  const newest = [...seenTrades].filter(([, x]) => x.quote > 0 && x.tokens > 0).sort((a, b) => b[1].timestamp - a[1].timestamp).slice(0, 200);
  seenTrades.clear();
  for (const [key, x] of newest) seenTrades.set(key, x);
  const byAddress = new Map(tokens.map((t) => [t.address, t]));
  return newest.flatMap(([, x]) => {
    const token = byAddress.get(x.token as Address);
    return token ? [{ ...x, token, usd: token.quoteUsd && x.quote * token.quoteUsd }] : [];
  }).slice(0, FEED);
}

type Remember = (pool: string, t: Token, x: Omit<Trade, "trader">, replace: boolean) => void;

/** Straight from the chain, within seconds of the trade. */
async function liveSwaps(pools: Map<string, Token>, remember: Remember) {
  try {
    const head = Number((await rpc("eth_blockNumber", [])).result);
    const { result } = await rpc("eth_getLogs", [{ address: POOL_MANAGER, topics: [SWAP_TOPIC, [...pools.keys()]], fromBlock: toHex(Math.max(0, head - LOG_BLOCKS)), toBlock: toHex(head) }]);
    for (const log of (result ?? []) as SwapLog[]) {
      const pool = log.topics[1].toLowerCase(), t = pools.get(pool);
      if (!t) continue;
      const x = readSwap(log, quoteOf(t.quote).decimals);
      // X Layer makes a block every second, so the distance from the head is the age.
      const timestamp = Math.floor(Date.now() / 1000) - (head - Number(log.blockNumber));
      const known = seenTrades.get(`${log.transactionHash.toLowerCase()}:${pool}:${x.side}`);
      remember(pool, t, { ...x, timestamp: known?.timestamp ?? timestamp, txHash: log.transactionHash }, true);
    }
  } catch (e) {
    if (!(e instanceof ChainError)) throw e;
  }
}

/** Anything older comes from GeckoTerminal, for the few busiest pools to stay inside its rate limit. */
async function olderSwaps(pools: Map<string, Token>, remember: Remember) {
  const ids = [...pools].sort(([, a], [, b]) => b.createdAt - a.createdAt).map(([id]) => id);
  const big = [...pools].sort(([, a], [, b]) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0)).map(([id]) => id);
  const pick = [...new Set([...ids.slice(0, 15), ...big.slice(0, 15)])].sort();
  const info = await json(`${GECKO}/pools/multi/${pick.join(",")}`, 120);
  const volume = (p: Raw) => num(p.attributes?.volume_usd?.h24);
  const busy = ((info?.data ?? []) as Raw[]).filter((p) => volume(p) > 0).sort((a, b) => volume(b) - volume(a)).slice(0, 5);
  await Promise.all(busy.map(async (p) => {
    const pool = str(p.attributes?.address).toLowerCase(), t = pools.get(pool);
    if (!t) return;
    for (const x of geckoTrades(await json(`${GECKO}/pools/${pool}/trades`, 60), t.address).slice(0, FEED)) remember(pool, t, x, false);
  }));
}
