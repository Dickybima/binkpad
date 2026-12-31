import type { Address } from "viem";
import type { QuoteSymbol } from "./quotes.ts";

export type Socials = Partial<Record<"twitter" | "telegram" | "website", string>>;

export type Token = {
  address: Address;
  name: string;
  symbol: string;
  image: string;
  creator: string;
  feeRecipient: string;
  createdAt: number;
  feePct: number;
  /** Currency the token is paired with. */
  quote: QuoteSymbol;
  /** Null while its dollar price is unavailable. */
  quoteUsd: number | null;
  /** Quote currency per token. */
  price: number;
  priceUsd: number | null;
  marketCapUsd: number | null;
};

export type TokenDetail = Token & {
  description: string;
  socials: Socials;
  /** Null until the market data provider has indexed the pool. */
  volume24hUsd: number | null;
  change24h: number | null;
};

export type Trade = { side: "buy" | "sell"; trader: string; quote: number; tokens: number; timestamp: number; txHash: string };
/** A trade of any Bink token, for the running feed. */
export type FeedTrade = Omit<Trade, "trader"> & { token: Token; usd: number | null };
export type TokenPage = { token: TokenDetail; trades: Trade[]; tradesReady: boolean };

export type Sort = "latest" | "mcap";
export type TokenList = { total: number; tokens: Token[] };
export type Quote = { side: "buy" | "sell"; amountIn: string; amountOut: string; feePct: number };
export type Fees = { totalUsd: number | null; tokens: (Token & { claim: number })[] };


export type AgentReply = { text: string; tokens?: Token[]; link?: { href: string; label: string }; /** Opens a trade the reader can confirm in the chat. */ trade?: { token: Token; side: "buy" | "sell"; amount: string } };

export type Treasury = { address: Address; totalUsd: number | null; balances: { quote: QuoteSymbol; amount: number; usd: number | null }[]; okbOpen: boolean };
/** "launch" is the purchase made in the launch transaction itself. */
export type BurnEvent = { kind: "launch" | "buy" | "burn"; amount: number; okb: number; timestamp: number; txHash: string };
export type Burns = { burned: number; share: number; okb: number; burns: number; events: BurnEvent[] };
