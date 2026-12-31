import { encodeAbiParameters, encodeFunctionData, keccak256, parseAbi, parseAbiParameters, type Address, type Hex } from "viem";

/** Uniswap's own contracts on X Layer. Pinned here so no outside service can redirect a trade. */
export const UNIVERSAL_ROUTER: Address = "0x1cd182C94FcF42277B80DbB9060F88024809E61E".toLowerCase() as Address;
export const PERMIT2: Address = "0x000000000022D473030F116dDEE9F6B43aC78BA3";
export const POOL_MANAGER: Address = "0x360e68faccca8ca495c1b759fd9eee466db9fb32";
/** Pools carry no Uniswap fee: the launchpad is their hook and charges the trading fee in the quote currency. */
export const TICK_SPACING = 200;

export const routerAbi = parseAbi(["function execute(bytes commands, bytes[] inputs, uint256 deadline) payable"]);
export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
]);
export const wokbAbi = parseAbi(["function deposit() payable"]);
export const permit2Abi = parseAbi([
  "function allowance(address owner, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)",
  "function approve(address token, address spender, uint160 amount, uint48 expiration)",
]);

export type Side = "buy" | "sell";

export function poolId(launchpad: Address, quote: Address, token: Address): Hex {
  return keccak256(encodeAbiParameters(parseAbiParameters("address,address,uint24,int24,address"), [quote, token, 0, TICK_SPACING, launchpad]));
}

const swapParams = [
  {
    type: "tuple",
    components: [
      { name: "key", type: "tuple", components: [
        { name: "currency0", type: "address" }, { name: "currency1", type: "address" }, { name: "fee", type: "uint24" }, { name: "tickSpacing", type: "int24" }, { name: "hooks", type: "address" },
      ] },
      { name: "zeroForOne", type: "bool" },
      { name: "amountIn", type: "uint128" },
      { name: "amountOutMinimum", type: "uint128" },
      { name: "minHopPriceX36", type: "uint256" },
      { name: "hookData", type: "bytes" },
    ],
  },
] as const;

/** Router call for one exact input swap: swap, pay the input, collect at least `minOut`. */
export function swapCall(launchpad: Address, quote: Address, token: Address, side: Side, amountIn: bigint, minOut: bigint, deadline: bigint): Hex {
  const buy = side === "buy";
  const [payIn, payOut] = buy ? [quote, token] : [token, quote];
  const pair = parseAbiParameters("address,uint256");
  const input = encodeAbiParameters(parseAbiParameters("bytes,bytes[]"), [
    "0x060c0f", // SWAP_EXACT_IN_SINGLE, SETTLE_ALL, TAKE_ALL
    [
      encodeAbiParameters(swapParams, [{ key: { currency0: quote, currency1: token, fee: 0, tickSpacing: TICK_SPACING, hooks: launchpad }, zeroForOne: buy, amountIn, amountOutMinimum: minOut, minHopPriceX36: 0n, hookData: "0x" }]),
      encodeAbiParameters(pair, [payIn, amountIn]),
      encodeAbiParameters(pair, [payOut, minOut]),
    ],
  ]);
  return encodeFunctionData({ abi: routerAbi, functionName: "execute", args: ["0x10", [input], deadline] }); // V4_SWAP
}

/** No swap can return this much, so the router reverts and reports what it would have paid. */
const IMPOSSIBLE = 2n ** 127n;
const TOO_LITTLE_RECEIVED = "0x8b063d73";

export const quoteCall = (launchpad: Address, quote: Address, token: Address, side: Side, amountIn: bigint) => swapCall(launchpad, quote, token, side, amountIn, IMPOSSIBLE, 2n ** 40n);

/** Reads the exact output from V4TooLittleReceived(minimum, received), or null for any other revert. */
export function readQuote(revert: string | undefined): bigint | null {
  return revert?.startsWith(TOO_LITTLE_RECEIVED) && revert.length >= 138 ? BigInt(`0x${revert.slice(74, 138)}`) : null;
}

/** Quote units per token unit, from the pool's square root price. */
export function priceFromSqrt(sqrtPriceX96: bigint): number {
  const root = Number(sqrtPriceX96) / 2 ** 96;
  return root ? 1 / (root * root) : 0;
}
