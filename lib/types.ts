import type { Address } from "viem";

export type Socials = Partial<Record<"twitter" | "telegram" | "discord" | "website" | "farcaster", string>>;

export type Token = {
  address: Address;
  name: string;
  symbol: string;
  image: string;
  creator: string;
  feeRecipient: string;
  createdAt: number;
  feePct: number;
  /** OKB per token. */
  price: number;
  /** Null while no OKB price is available. */
  priceUsd: number | null;
  marketCapUsd: number | null;
  marketCapOkb: number;
  progress: number;
  graduated: boolean;
};

export type TokenDetail = Token & {
  description: string;
  socials: Socials;
  okbUsd: number | null;
  /** Null until the market data provider has indexed the pool. */
  volume24hUsd: number | null;
  change24h: number | null;
};

export type Trade = { side: "buy" | "sell"; trader: string; okb: number; tokens: number; timestamp: number; txHash: string };
export type TokenPage = { token: TokenDetail; trades: Trade[]; tradesReady: boolean };

export type Sort = "latest" | "mcap" | "graduating" | "graduated";
export type TokenList = { total: number; tokens: Token[] };
export type Quote = { side: "buy" | "sell"; amountIn: string; amountOut: string; feePct: number };
export type Fees = { totalOkb: number; totalUsd: number | null; tokens: (Token & { claimOkb: number; claimTokens: number })[] };

export type Model = {
  id: string; name: string; provider: string; inputs: string[]; context: number; maxOutput: number | null; created: number;
  input: number; output: number; cacheRead: number | null; cacheWrite: number | null;
};

export type AgentReply = { text: string; tokens?: Token[]; link?: { href: string; label: string } };
