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
export type TokenPage = { token: TokenDetail; trades: Trade[]; tradesReady: boolean };

export type Sort = "latest" | "mcap";
export type TokenList = { total: number; tokens: Token[] };
export type Quote = { side: "buy" | "sell"; amountIn: string; amountOut: string; feePct: number };
export type Fees = { totalUsd: number | null; tokens: (Token & { claim: number })[] };

export type Model = {
  id: string; name: string; provider: string; inputs: string[]; context: number; maxOutput: number | null; created: number;
  input: number; output: number; cacheRead: number | null; cacheWrite: number | null;
};

export type AgentReply = { text: string; tokens?: Token[]; link?: { href: string; label: string } };
