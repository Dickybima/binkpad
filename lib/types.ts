export type Socials = Partial<Record<"twitter" | "telegram" | "discord" | "website" | "farcaster", string>>;

export type Token = {
  address: string;
  name: string;
  symbol: string;
  image: string;
  description: string;
  creator: string;
  quote: string;
  launchedAt: number;
  priceUsd: number;
  marketCapUsd: number;
  progress: number;
  graduated: boolean;
  feePct: number;
  socials: Socials;
};

export type TokenDetail = Token & {
  /** USD value of one unit of the asset the token is paired with. */
  quoteUsd: number;
  supply: number;
  holders: number;
  volume24hUsd: number;
  change24h: number | null;
  txHash: string;
};

export type Trade = {
  side: "buy" | "sell";
  trader: string;
  quote: number;
  tokens: number;
  timestamp: number;
  txHash: string;
};

export type Sort = "latest" | "mcap" | "graduating" | "graduated";
export type TokenList = { total: number; tokens: Token[] };
export type Quote = { side: "buy" | "sell"; amountIn: number; amountOut: number; feePct: number };

export type Model = {
  id: string;
  name: string;
  provider: string;
  inputs: string[];
  context: number;
  maxOutput: number | null;
  created: number;
  input: number;
  output: number;
  cacheRead: number | null;
  cacheWrite: number | null;
};

export type AgentReply = {
  text: string;
  tokens?: Token[];
  link?: { href: string; label: string };
};
