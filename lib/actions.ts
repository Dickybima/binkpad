import { encodeFunctionData, maxUint160, parseEther, toHex, type Address, type Hex } from "viem";
import { LAUNCHPAD } from "./config";
import { launchpadAbi } from "./launchpad";
import { ChainError, quoteSwap, readContract } from "./rpc";
import { erc20Abi, PERMIT2, permit2Abi, swapCall, UNIVERSAL_ROUTER, type Side } from "./uniswap";

/** No `to` means a contract deployment. */
export type Tx = { to?: Address; data: Hex; value?: bigint };
export type Receipt = { hash: Hex; logs: { address: string; topics: Hex[]; data: Hex }[]; contractAddress: string | null };
export type Send = (tx: Tx) => Promise<Receipt>;
type Say = (text: string) => void;

const minutes = (n: number) => Math.floor(Date.now() / 1000) + n * 60;

/** Quotes, approves when selling, then swaps. Each step waits for the one before it. */
export async function swap(p: { token: Address; symbol: string; feePct: number; side: Side; amount: string; slippagePct: number; wallet: string; send: Send; say: Say }): Promise<{ receipt: Receipt; expected: bigint }> {
  const { token, side, send, say } = p;
  const owner = p.wallet as Address;
  const fee = Math.round(p.feePct * 10_000);
  const amount = parseEther(p.amount);

  if (side === "sell") {
    if (amount > maxUint160) throw new ChainError("That amount is too large.");
    if ((await readContract(token, erc20Abi, "balanceOf", [owner])) < amount) throw new ChainError(`You do not hold that much $${p.symbol}.`);
    // Approvals cover this sale only, and the router's one expires on its own.
    if ((await readContract(token, erc20Abi, "allowance", [owner, PERMIT2])) < amount) {
      say("Step 1 of 3: allow this amount in your wallet");
      await send({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [PERMIT2, amount] }) });
    }
    const [allowed, expires] = await readContract(PERMIT2, permit2Abi, "allowance", [owner, token, UNIVERSAL_ROUTER]);
    if (allowed < amount || expires < minutes(2)) {
      say("Step 2 of 3: let Uniswap use it for 30 minutes");
      await send({ to: PERMIT2, data: encodeFunctionData({ abi: permit2Abi, functionName: "approve", args: [token, UNIVERSAL_ROUTER, amount, minutes(30)] }) });
    }
  }

  say("Getting the latest price…");
  const expected = await quoteSwap(token, fee, side, amount);
  const minOut = (expected * BigInt(Math.round((100 - p.slippagePct) * 100))) / 10_000n;
  say(`Confirm the ${side} in your wallet`);
  const receipt = await send({ to: UNIVERSAL_ROUTER, data: swapCall(token, fee, side, amount, minOut, BigInt(minutes(10))), value: side === "buy" ? amount : undefined });
  return { receipt, expected };
}

export async function launchToken(p: { name: string; symbol: string; metadata: Hex; feeRecipient: Address; feePct: number; firstBuy: string; send: Send }): Promise<Address> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const receipt = await p.send({
    to: LAUNCHPAD,
    data: encodeFunctionData({ abi: launchpadAbi, functionName: "launch", args: [p.name, p.symbol, p.metadata, p.feeRecipient, p.feePct * 10_000, salt] }),
    value: p.firstBuy ? parseEther(p.firstBuy) : undefined,
  });
  // Launched(token indexed, creator indexed, ...) is the only launchpad event with three topics in this call.
  const log = receipt.logs.find((l) => l.address.toLowerCase() === LAUNCHPAD.toLowerCase() && l.topics.length === 3);
  if (!log) throw new ChainError("The launch went through but its token address was not found. Check the explorer.");
  return `0x${log.topics[1].slice(26)}`;
}

export function collectFees(token: Address, send: Send): Promise<Receipt> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  return send({ to: LAUNCHPAD, data: encodeFunctionData({ abi: launchpadAbi, functionName: "collect", args: [token] }) });
}
