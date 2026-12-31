import { encodeFunctionData, formatEther, maxUint128, parseUnits, toHex, parseAbi, type Address, type Hex } from "viem";
import { LAUNCHPAD } from "./config";
import { launchpadAbi } from "./launchpad";
import { MULTICALL } from "./multicall";
import { isNative, NATIVE, quoteOf, type QuoteToken } from "./quotes";
import { ChainError, ethCall, quoteSwap, readContract } from "./rpc";
import { erc20Abi, PERMIT2, permit2Abi, swapCall, wokbAbi, UNIVERSAL_ROUTER, type Side } from "./uniswap";

export type Tx = { to: Address; data: Hex; value?: bigint };
export type Receipt = { hash: Hex; logs: { address: string; topics: Hex[]; data: Hex }[] };
export type Send = (tx: Tx) => Promise<Receipt>;
type Say = (text: string) => void;

const minutes = (n: number) => Math.floor(Date.now() / 1000) + n * 60;

/** Lets Permit2, and through it Uniswap's router, take exactly `amount` of an ERC-20. */
async function approveRouter(token: Address, owner: Address, amount: bigint, send: Send, say: Say) {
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

/** Checks an ERC-20 payment is covered. A WOKB shortfall is wrapped from the wallet's own OKB. */
async function requireBalance(token: Address, owner: Address, amount: bigint, name: string, send: Send, say: Say) {
  const short = amount - (await readContract(token, erc20Abi, "balanceOf", [owner]));
  if (short <= 0n) return;
  if (token !== quoteOf("WOKB").address) throw new ChainError(`Not enough ${name} in this wallet.`);
  say(`First, wrap ${formatEther(short)} OKB into WOKB`);
  await send({ to: token, data: encodeFunctionData({ abi: wokbAbi, functionName: "deposit" }), value: short });
}

/** Approves what an ERC-20 payment needs, quotes, then swaps. Each step waits for the one before it. */
export async function swap(p: { token: Address; symbol: string; quote: QuoteToken; side: Side; amount: string; slippagePct: number; wallet: string; send: Send; say: Say }): Promise<{ receipt: Receipt; expected: bigint }> {
  const { token, quote, side, send, say } = p;
  const owner = p.wallet as Address;
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  const buy = side === "buy";
  const amount = parseUnits(p.amount, buy ? quote.decimals : 18);
  if (!amount) throw new ChainError("That amount is too small.");
  if (amount > maxUint128) throw new ChainError("That amount is too large.");

  const native = buy && isNative(quote);
  if (!native) {
    const pay = buy ? quote.address : token;
    await requireBalance(pay, owner, amount, buy ? quote.symbol : `$${p.symbol}`, send, say);
    await approveRouter(pay, owner, amount, send, say);
  }

  say("Getting the latest price…");
  const expected = await quoteSwap(quote.address, token, side, amount);
  const minOut = (expected * BigInt(Math.round((100 - p.slippagePct) * 100))) / 10_000n;
  say(`Confirm the ${side} in your wallet`);
  const receipt = await send({ to: UNIVERSAL_ROUTER, data: swapCall(LAUNCHPAD, quote.address, token, side, amount, minOut, BigInt(minutes(10))), value: native ? amount : undefined });
  return { receipt, expected };
}

export async function launchToken(p: { name: string; symbol: string; metadata: Hex; feeRecipient: Address; feePct: number; quote: QuoteToken; firstBuy: string; wallet: string; send: Send; say: Say }): Promise<Address> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  const owner = p.wallet as Address;
  const firstBuy = p.firstBuy ? parseUnits(p.firstBuy, p.quote.decimals) : 0n;
  const native = isNative(p.quote);
  if (firstBuy && !native) {
    await requireBalance(p.quote.address, owner, firstBuy, p.quote.symbol, p.send, p.say);
    if ((await readContract(p.quote.address, erc20Abi, "allowance", [owner, LAUNCHPAD])) < firstBuy) {
      p.say(`Allow ${p.firstBuy} ${p.quote.symbol} for the first buy`);
      await p.send({ to: p.quote.address, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [LAUNCHPAD, firstBuy] }) });
    }
  }
  p.say("Confirm the launch in your wallet");
  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const receipt = await p.send({
    to: LAUNCHPAD,
    data: encodeFunctionData({ abi: launchpadAbi, functionName: "launch", args: [p.name, p.symbol, p.metadata, p.feeRecipient, p.feePct * 10_000, p.quote.address, firstBuy, salt] }),
    value: native ? firstBuy : undefined,
  });
  // Launched(token indexed, creator indexed, ...) is the only launchpad event with three topics in this call.
  const log = receipt.logs.find((l) => l.address.toLowerCase() === LAUNCHPAD.toLowerCase() && l.topics.length === 3);
  if (!log) throw new ChainError("The launch went through but its token address was not found. Check the explorer.");
  return `0x${log.topics[1].slice(26)}`;
}

const multicallAbi = parseAbi(["struct Call { address target; bool allowFailure; bytes callData; }", "function aggregate3(Call[] calls) payable"]);

/**
 * One transaction that pays the creator and sends Bink's share in the same currency to the treasury.
 * Going through Multicall3 is safe: the launchpad pays fixed wallets whoever calls it.
 *
 * Both calls must succeed. Marking the second as optional would let wallets estimate just enough gas
 * for the first and skip the other silently. If the pair cannot run, the creator still gets paid alone.
 */
export async function collectFees(token: Address, quote: QuoteToken, send: Send): Promise<Receipt> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  const target = LAUNCHPAD;
  const collect = encodeFunctionData({ abi: launchpadAbi, functionName: "collect", args: [token] });
  const withdraw = encodeFunctionData({ abi: launchpadAbi, functionName: "withdrawTreasury", args: [quote.address] });
  const both = { to: MULTICALL, data: encodeFunctionData({ abi: multicallAbi, functionName: "aggregate3", args: [[collect, withdraw].map((callData) => ({ target, allowFailure: false, callData }))] }) };
  return send((await ethCall(both)).ok ? both : { to: target, data: collect });
}

/** Lets new tokens be paired with plain OKB. The contract only accepts this from the treasury wallet. */
export function openOkbPair(send: Send): Promise<Receipt> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  return send({ to: LAUNCHPAD, data: encodeFunctionData({ abi: launchpadAbi, functionName: "setQuote", args: [NATIVE.address, NATIVE.startTick] }) });
}

/** Sends Bink's share in one currency to the treasury wallet, whoever calls it. */
export function withdrawTreasury(quote: QuoteToken, send: Send): Promise<Receipt> {
  if (!LAUNCHPAD) throw new ChainError("The launchpad is not live yet.");
  return send({ to: LAUNCHPAD, data: encodeFunctionData({ abi: launchpadAbi, functionName: "withdrawTreasury", args: [quote.address] }) });
}
