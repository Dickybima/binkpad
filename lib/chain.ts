import { CHAIN } from "./config";
import { decodeBalances, encodeBalances, MULTICALL } from "./multicall";
import { ChainError, ethCall } from "./rpc";

/** OKB balance and token balances in one request. A null means that token could not be read. */
export async function balances(wallet: string, tokens: string[] = []): Promise<{ okb: number; tokens: (number | null)[] }> {
  const res = await ethCall({ to: MULTICALL, data: encodeBalances(wallet, tokens) as `0x${string}` });
  if (!res.ok) throw new ChainError(`${CHAIN.name} did not answer. Try again in a moment.`);
  const [okb, ...rest] = decodeBalances(res.data);
  if (okb === null || rest.length !== tokens.length) throw new ChainError(`${CHAIN.name} did not answer. Try again in a moment.`);
  return { okb, tokens: rest };
}
