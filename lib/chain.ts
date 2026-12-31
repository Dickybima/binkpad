import { CHAIN } from "./config";
import { decodeBalances, encodeBalances, MULTICALL } from "./multicall";

const DOWN = "The Elysium network did not answer. Reload to try again.";

async function call(data: string, tries = 3): Promise<string> {
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, 700 * i));
    try {
      const res = await fetch(CHAIN.rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: MULTICALL, data }, "latest"] }),
      });
      const { result } = (await res.json()) as { result?: string };
      if (result && result !== "0x") return result;
    } catch {
      // Retried below; the public RPC rate limits bursts.
    }
  }
  throw new Error(DOWN);
}

/** HYPE balance and token balances in a single request. A null means that token could not be read. */
export async function balances(wallet: string, tokens: string[] = []): Promise<{ hype: number; tokens: (number | null)[] }> {
  const [hype, ...rest] = decodeBalances(await call(encodeBalances(wallet, tokens)));
  if (hype === null || rest.length !== tokens.length) throw new Error(DOWN);
  return { hype, tokens: rest };
}
