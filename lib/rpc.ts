import { decodeFunctionResult, encodeFunctionData, type Abi, type Address, type ContractFunctionName, type ContractFunctionArgs, type ContractFunctionReturnType, type Hex } from "viem";
import { CHAIN, LAUNCHPAD } from "./config";
import { quoteCall, readQuote, UNIVERSAL_ROUTER, type Side } from "./uniswap";

/** Next.js caching hints; the browser ignores them. */
type Cache = { revalidate: number | false };
export type CallResult = { ok: true; data: Hex } | { ok: false; revert?: Hex; message: string };

export class ChainError extends Error {}
export class RevertError extends Error {
  readonly data?: Hex;
  constructor(data?: Hex) {
    super("The contract refused this call.");
    this.data = data;
  }
}

/** JSON-RPC with short retries, because the public X Layer endpoint limits bursts. */
export async function rpc(method: string, params: unknown[], cache?: Cache): Promise<{ result?: unknown; error?: { code: number; message: string; data?: Hex } }> {
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((r) => setTimeout(r, 350 * i));
    try {
      const res = await fetch(CHAIN.rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(10_000),
        ...(cache ? { next: cache } : { cache: "no-store" }),
      } as RequestInit);
      const body = await res.json();
      // Reverts and missing funds are answers. Anything else, such as a rate limit, is worth another try.
      if (!body.error || body.error.code === 3 || /revert|funds/i.test(body.error.message ?? "")) return body;
    } catch {
      // Network trouble: retry.
    }
  }
  throw new ChainError("X Layer did not answer. Try again in a moment.");
}

export async function ethCall(tx: { to: Address; data: Hex; from?: string; value?: bigint }, cache?: Cache): Promise<CallResult> {
  const { result, error } = await rpc("eth_call", [{ ...tx, value: tx.value ? `0x${tx.value.toString(16)}` : undefined }, "latest"], cache);
  return error ? { ok: false, revert: error.data, message: error.message } : { ok: true, data: result as Hex };
}

export async function readContract<const A extends Abi, F extends ContractFunctionName<A, "view">, const Args extends ContractFunctionArgs<A, "view", F>>(
  address: Address, abi: A, functionName: F, args: Args, cache?: Cache,
): Promise<ContractFunctionReturnType<A, "view", F, Args>> {
  const res = await ethCall({ to: address, data: encodeFunctionData({ abi, functionName, args } as never) }, cache);
  if (!res.ok) throw new RevertError(res.revert);
  if (res.data === "0x") throw new ChainError("The contract is not on this network.");
  return decodeFunctionResult({ abi, functionName, data: res.data } as never) as never;
}

/** Exact output of a swap right now, asked from Uniswap's router itself. */
export async function quoteSwap(quote: Address, token: Address, side: Side, amountIn: bigint): Promise<bigint> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  const res = await ethCall({ to: UNIVERSAL_ROUTER, data: quoteCall(LAUNCHPAD, quote, token, side, amountIn), from: "0x000000000000000000000000000000000000bEEF" });
  const out = res.ok ? null : readQuote(res.revert);
  if (!out) throw new ChainError("No quote is available for this size.");
  return out;
}
