import { decodeEventLog, parseAbi, toEventSelector, type Hex } from "viem";

/** Uniswap v4 emits this from the pool manager for every swap in every pool on the chain. */
const swapAbi = parseAbi(["event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)"]);
export const SWAP_TOPIC = toEventSelector(swapAbi[0]);
export type SwapLog = { topics: Hex[]; data: Hex; blockNumber: Hex; transactionHash: Hex };

/** Amounts are signed from the trader's side: what they paid is negative. The token is always currency1. */
export function readSwap(log: SwapLog, quoteDecimals: number) {
  const { args } = decodeEventLog({ abi: swapAbi, topics: log.topics as [Hex, ...Hex[]], data: log.data });
  const size = (n: bigint, decimals: number) => Number(n < 0n ? -n : n) / 10 ** decimals;
  return { pool: args.id, side: args.amount1 > 0n ? ("buy" as const) : ("sell" as const), quote: size(args.amount0, quoteDecimals), tokens: size(args.amount1, 18) };
}
