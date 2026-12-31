import "server-only";
import { unstable_cache } from "next/cache";
import { erc20Abi, formatEther, toHex, type Address, type Hex } from "viem";
import { memo } from "./memo";
import { OFFICIAL_TOKEN, OFFICIAL_WALLET } from "./official";
import { readContract, rpc } from "./rpc";
import { SUPPLY } from "./launchpad";
import type { BurnEvent, Burns } from "./types";

const DEAD = "0x000000000000000000000000000000000000dEaD";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const same = (topic: string | undefined, address: string) => topic?.slice(-40).toLowerCase() === address.slice(2).toLowerCase();

/** Checked on chain. Later transactions of the official wallet are found from here on. */
const KNOWN: BurnEvent[] = [
  { kind: "launch", amount: 16024508.360068707, okb: 0.5, timestamp: 1798727252, txHash: "0xd891d13f6f32a8a6ba395ccfe4f157eee1e2b808ed70799604dd87749c08ec29" },
  { kind: "burn", amount: 16024508.360068707, okb: 0, timestamp: 1798727431, txHash: "0x7359a587f8e05fe249174bbf71f761351ce21d8c121f090ef689b5229511fe99" },
  { kind: "buy", amount: 1628176.8576694336, okb: 0.1, timestamp: 1798728305, txHash: "0xb4cf863c665606a01df1dc3fb0a3312e25e2418cc2e9ea17fe764405c0bfc038" },
  { kind: "buy", amount: 1543917.7379172973, okb: 0.1, timestamp: 1798728364, txHash: "0xc87ff615215b20512fe933b40916e2290fff3aa0c6ed5fd30b52e1829f2e0d83" },
  { kind: "burn", amount: 3172094.595586731, okb: 0, timestamp: 1798728431, txHash: "0x38344129a816dfe3c57cd4fc73923add8b5c0d211dc44ff0de31c753eabfcd4e" },
  { kind: "buy", amount: 1329879.7053278707, okb: 0.1, timestamp: 1798729557, txHash: "0x7a16be3ef1412893670ca711c2344421f7d9b89bdd5df982202094044cdcca2d" },
  { kind: "burn", amount: 1329879.7053278707, okb: 0, timestamp: 1798729725, txHash: "0xcad1e374d1d4984aa0edb52b2e0f8e8326450d5e09b0404ef4018c6f412b4da8" },
];
const NEXT = { nonce: 9, block: 79960689 };
/** Lookups of new transactions per refresh; the rest follow on the next ones. */
const BATCH = 4;

async function ask<T>(method: string, params: unknown[]): Promise<T> {
  const { result, error } = await rpc(method, params);
  if (error || result == null) throw new Error(`${method} gave no result`);
  return result as T;
}
const sentBy = async (block: number) => Number(await ask<Hex>("eth_getTransactionCount", [OFFICIAL_WALLET, toHex(block)]));

type Tx = { hash: Hex; from: Address; nonce: Hex; value: Hex };
type Receipt = { status: Hex; logs: { address: Address; topics: Hex[]; data: Hex }[] };

/**
 * The official wallet's transaction with this nonce. The public node has no address history and reads logs
 * only 100 blocks at a time, but the wallet's transaction count at any past block leads to the right one.
 */
async function find(nonce: number, from: number): Promise<{ block: number; events: BurnEvent[] }> {
  const head = Number(await ask<Hex>("eth_blockNumber", []));
  let lo = from, hi = from;
  for (let step = 64; hi < head && (await sentBy(hi)) <= nonce; step *= 2) {
    lo = hi + 1;
    hi = Math.min(head, hi + step);
  }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if ((await sentBy(mid)) > nonce) hi = mid;
    else lo = mid + 1;
  }
  const block = await ask<{ timestamp: Hex; transactions: Tx[] }>("eth_getBlockByNumber", [toHex(lo), true]);
  const tx = block.transactions.find((t) => t.from.toLowerCase() === OFFICIAL_WALLET.toLowerCase() && Number(t.nonce) === nonce);
  if (!tx) throw new Error("Transaction not found in its block");
  const receipt = await ask<Receipt>("eth_getTransactionReceipt", [tx.hash]);
  let bought = 0n, burned = 0n;
  for (const l of Number(receipt.status) ? receipt.logs : []) {
    if (l.address.toLowerCase() !== OFFICIAL_TOKEN.toLowerCase() || l.topics[0] !== TRANSFER) continue;
    if (same(l.topics[2], OFFICIAL_WALLET)) bought += BigInt(l.data);
    if (same(l.topics[1], OFFICIAL_WALLET) && same(l.topics[2], DEAD)) burned += BigInt(l.data);
  }
  const base = { timestamp: Number(block.timestamp), txHash: tx.hash };
  const okb = Number(formatEther(BigInt(tx.value)));
  const events: BurnEvent[] = [];
  // Tokens that arrive without a payment were not bought.
  if (bought && okb) events.push({ kind: "buy", amount: Number(formatEther(bought)), okb, ...base });
  if (burned) events.push({ kind: "burn", amount: Number(formatEther(burned)), okb: 0, ...base });
  return { block: lo, events };
}
// Past transactions never change. Failures throw, so they are not kept.
const findCached = unstable_cache(find, ["official-wallet-tx-v1"], { revalidate: false });

async function history(): Promise<BurnEvent[]> {
  const events = [...KNOWN];
  try {
    const count = Number(await ask<Hex>("eth_getTransactionCount", [OFFICIAL_WALLET, "latest"]));
    let block = NEXT.block;
    const deadline = Date.now() + 25_000;
    let looked = 0;
    for (let nonce = NEXT.nonce; nonce < count && looked < BATCH && Date.now() < deadline; nonce++) {
      const t = Date.now();
      const tx = await findCached(nonce, block);
      if (Date.now() - t > 200) looked++;
      block = tx.block;
      events.push(...tx.events);
    }
  } catch (e) {
    console.error("burn history", e);
  }
  return events.reverse();
}

export async function getBurns(): Promise<Burns> {
  const [burned, events] = await Promise.all([
    memo("burned", 15, async () => Number(formatEther(await readContract(OFFICIAL_TOKEN, erc20Abi, "balanceOf", [DEAD])))),
    memo("burn-history", 30, history),
  ]);
  return { burned, share: burned / SUPPLY, okb: events.reduce((n, e) => n + e.okb, 0), burns: events.filter((e) => e.kind === "burn").length, events };
}
