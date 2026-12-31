// Runs the launchpad against a local fork of X Layer, with Uniswap's live contracts.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { createPublicClient, createWalletClient, encodeAbiParameters, http, keccak256, parseAbi, parseEther, toHex, zeroAddress, type Address, type Hex } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { launchpadAbi, progress } from "../../lib/launchpad.ts";
import { erc20Abi, PERMIT2, permit2Abi, POOL_MANAGER, poolId, priceFromSqrt, quoteCall, readQuote, swapCall, UNIVERSAL_ROUTER } from "../../lib/uniswap.ts";

const PORT = Number(process.env.PORT ?? 8599);
const url = `http://127.0.0.1:${PORT}`;
const chain = { id: 196, name: "fork", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [url] } } } as const;
const account = (addressIndex: number) => mnemonicToAccount("test test test test test test test test test test test junk", { addressIndex });
const [deployer, creator, trader, treasury] = [0, 1, 2, 3].map(account);
const pub = createPublicClient({ chain, transport: http(url), pollingInterval: 50 });
const wallet = createWalletClient({ chain, transport: http(url) });

let anvil: ChildProcess;
let pad: Address;
let salt = 0;

async function send(tx: { from: typeof creator; to?: Address; data: Hex; value?: bigint }) {
  const hash = await wallet.sendTransaction({ account: tx.from, to: tx.to, data: tx.data, value: tx.value });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  assert.equal(receipt.status, "success");
  return receipt;
}
const read = (functionName: string, args: unknown[] = []) => pub.readContract({ address: pad, abi: launchpadAbi, functionName, args } as never) as Promise<never>;
const held = (token: Address, who: Address) => pub.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] });

async function launch(over: Partial<{ name: string; symbol: string; metadata: Hex; to: Address; fee: number; salt: Hex; value: bigint }> = {}) {
  const args = [over.name ?? "Moon Cat", over.symbol ?? "MCAT", over.metadata ?? "0x", over.to ?? creator.address, over.fee ?? 10_000, over.salt ?? toHex(++salt, { size: 32 })] as const;
  const { request, result } = await pub.simulateContract({ account: creator, address: pad, abi: launchpadAbi, functionName: "launch", args, value: over.value ?? 0n });
  const receipt = await pub.waitForTransactionReceipt({ hash: await wallet.writeContract(request) });
  assert.equal(receipt.status, "success");
  return { token: result, receipt };
}
async function quote(token: Address, fee: number, side: "buy" | "sell", amount: bigint) {
  const body = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ from: trader.address, to: UNIVERSAL_ROUTER, data: quoteCall(token, fee, side, amount) }, "latest"] };
  const { error } = await (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
  const out = readQuote(error?.data);
  assert.ok(out, "router quote");
  return out;
}
const deadline = () => BigInt(Math.floor(Date.now() / 1000) + 3600);
const buy = async (token: Address, fee: number, value: bigint, min = 0n) => send({ from: trader, to: UNIVERSAL_ROUTER, value, data: swapCall(token, fee, "buy", value, min, deadline()) });
async function sell(token: Address, fee: number, amount: bigint, min = 0n) {
  await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ account: trader, address: token, abi: erc20Abi, functionName: "approve", args: [PERMIT2, amount] }) });
  await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ account: trader, address: PERMIT2, abi: permit2Abi, functionName: "approve", args: [token, UNIVERSAL_ROUTER, amount, Number(deadline())] }) });
  return send({ from: trader, to: UNIVERSAL_ROUTER, data: swapCall(token, fee, "sell", amount, min, deadline()) });
}

before(async () => {
  const bin = process.env.ANVIL ?? "node_modules/@foundry-rs/anvil-linux-amd64/bin/anvil";
  anvil = spawn(bin, ["--fork-url", process.env.RPC_URL ?? "https://rpc.xlayer.tech", "--port", String(PORT), "--silent"], { stdio: "inherit" });
  for (let i = 0; ; i++) {
    if (await pub.getChainId().catch(() => 0)) break;
    assert.ok(i < 100, "anvil did not start");
    await new Promise((r) => setTimeout(r, 200));
  }
  // The standard test keys are public, so on a live chain someone may have put code or odd state on them.
  for (const a of [deployer, creator, trader, treasury]) await pub.request({ method: "anvil_setCode", params: [a.address, "0x"] } as never);
  const { bytecode } = JSON.parse(readFileSync("contracts/BinkLaunchpad.json", "utf8"));
  const receipt = await send({ from: deployer, data: (bytecode + encodeAbiParameters([{ type: "address" }, { type: "address" }], [POOL_MANAGER, treasury.address]).slice(2)) as Hex });
  pad = receipt.contractAddress!;
  console.log("deploy gas", receipt.gasUsed);
});
after(() => { anvil?.kill(); });

test("a launch puts the whole supply in a v4 pool at the opening price", async () => {
  const { token, receipt } = await launch();
  console.log("launch gas", receipt.gasUsed);
  assert.ok((await held(token, pad)) < 10n ** 9n, "only rounding dust stays behind");
  assert.ok((await held(token, POOL_MANAGER)) > 10n ** 27n - 10n ** 9n);
  const v = (await read("get", [token])) as { sqrtPriceX96: bigint; name: string };
  const fdv = priceFromSqrt(v.sqrtPriceX96) * 1e9;
  assert.ok(fdv > 29.9 && fdv < 30.3, `opening value ${fdv}`);
  assert.equal(progress(priceFromSqrt(v.sqrtPriceX96)) < 0.01, true);
  assert.equal(await read("poolIdOf", [token]), poolId(token, 10_000));
});

test("the first buy lands in the launch transaction", async () => {
  const { token } = await launch({ value: parseEther("1") });
  const got = Number(await held(token, creator.address)) / 1e18;
  // Constant product from 30.09 virtual coins, after the 1% fee: about 31.9 million tokens.
  assert.ok(got > 31.6e6 && got < 32.1e6, String(got));
  assert.equal(await pub.getBalance({ address: pad }), 0n);
});

test("anyone can buy and sell through Uniswap's router at the quoted amount, for every fee", async () => {
  for (const fee of [10_000, 20_000, 30_000, 50_000, 100_000]) {
    const { token } = await launch({ fee });
    const out = await quote(token, fee, "buy", parseEther("2"));
    await buy(token, fee, parseEther("2"), out);
    const mine = await held(token, trader.address);
    assert.equal(mine, out);
    const back = await quote(token, fee, "sell", mine);
    await sell(token, fee, mine, back);
    assert.equal(await held(token, trader.address), 0n);
    const kept = Number(back) / 2e18;
    // Constant product from the opening reserves, with the fee taken from each input.
    const f = 1 - fee / 1e6, v0 = 1.0001 ** -173_200 * 1e9, x1 = v0 + 2 * f, k = v0 * 1e9;
    const want = (x1 - k / (k / x1 + f * (1e9 - k / x1))) / 2;
    assert.ok(Math.abs(kept - want) < 1e-6, `round trip at ${fee}: ${kept} vs ${want}`);
  }
});

test("a trade below the minimum output reverts", async () => {
  const { token } = await launch();
  const out = await quote(token, 10_000, "buy", parseEther("1"));
  await assert.rejects(pub.call({ account: trader, to: UNIVERSAL_ROUTER, value: parseEther("1"), data: swapCall(token, 10_000, "buy", parseEther("1"), out + 1n, deadline()) }));
});

test("fees split 80/20 and match the claimable view", async () => {
  const recipient = "0x00000000000000000000000000000000000Fee01" as Address;
  const { token } = await launch({ fee: 50_000, to: recipient });
  await buy(token, 50_000, parseEther("10"));
  await sell(token, 50_000, (await held(token, trader.address)) / 2n);
  const [native, tokens] = (await read("claimable", [token])) as [bigint, bigint];
  assert.ok(native > parseEther("0.3999") && native <= parseEther("0.4"), String(native));
  assert.ok(tokens > 0n);

  const before = await pub.getBalance({ address: recipient });
  const treasuryBefore = (await read("treasuryBalance", [zeroAddress])) as bigint;
  // A stranger pays the gas, the recipient gets the money.
  await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ account: trader, address: pad, abi: launchpadAbi, functionName: "collect", args: [token] }) });
  const near = (a: bigint, b: bigint) => assert.ok(a - b <= 10n && b - a <= 10n, `${a} vs ${b}`);
  near((await pub.getBalance({ address: recipient })) - before, native);
  near(await held(token, recipient), tokens);
  const cut = ((await read("treasuryBalance", [zeroAddress])) as bigint) - treasuryBefore;
  near(cut * 4n, native);
  assert.deepEqual(await read("claimable", [token]), [0n, 0n]);

  const due = (await read("treasuryBalance", [zeroAddress])) as bigint;
  const t0 = await pub.getBalance({ address: treasury.address });
  await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ account: trader, address: pad, abi: launchpadAbi, functionName: "withdrawTreasury", args: [zeroAddress] }) });
  assert.equal((await pub.getBalance({ address: treasury.address })) - t0, due);
  // The market still works after fees leave.
  await buy(token, 50_000, parseEther("1"));
});

test("liquidity never leaves the pool", async () => {
  const { token } = await launch({ fee: 10_000 });
  await buy(token, 10_000, parseEther("5"));
  const liquidity = async () => {
    const id = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [poolId(token, 10_000), 6n]));
    return pub.readContract({ address: POOL_MANAGER, abi: parseAbi(["function extsload(bytes32) view returns (bytes32)"]), functionName: "extsload", args: [toHex(BigInt(id) + 3n, { size: 32 })] });
  };
  const start = await liquidity();
  assert.equal(BigInt(start), await read("launchLiquidity"));
  await pub.waitForTransactionReceipt({ hash: await wallet.writeContract({ account: trader, address: pad, abi: launchpadAbi, functionName: "collect", args: [token] }) });
  assert.equal(await liquidity(), start);
  const { abi } = JSON.parse(readFileSync("contracts/BinkLaunchpad.json", "utf8"));
  const writes = abi.filter((x: { type: string; stateMutability: string }) => x.type === "function" && !["view", "pure"].includes(x.stateMutability)).map((x: { name: string }) => x.name).sort();
  assert.deepEqual(writes, ["collect", "launch", "setFeeRecipient", "setTreasury", "unlockCallback", "withdrawTreasury"]);
});

test("outsiders cannot call protected functions", async () => {
  const { token } = await launch();
  const tryAs = (who: typeof trader, functionName: string, args: unknown[]) => pub.simulateContract({ account: who, address: pad, abi: launchpadAbi, functionName, args } as never);
  await assert.rejects(tryAs(trader, "setFeeRecipient", [token, trader.address]), /NotAllowed/);
  await assert.rejects(tryAs(creator, "setTreasury", [creator.address]), /NotAllowed/);
  await assert.rejects(tryAs(trader, "collect", [trader.address]), /UnknownToken/);
  await assert.rejects(pub.simulateContract({ account: trader, address: pad, abi: parseAbi(["function unlockCallback(bytes) returns (bytes)", "error NotPoolManager()"]), functionName: "unlockCallback", args: ["0x"] }), /NotPoolManager/);
  await assert.rejects(pub.call({ account: trader, to: pad, value: 1n }));
  await tryAs(creator, "setFeeRecipient", [token, trader.address]);
});

test("invalid launches are refused", async () => {
  await assert.rejects(launch({ name: "" }), /BadName/);
  await assert.rejects(launch({ symbol: "" }), /BadSymbol/);
  await assert.rejects(launch({ fee: 0 }), /BadFee/);
  await assert.rejects(launch({ fee: 990_000 }), /BadFee/);
  await assert.rejects(launch({ to: zeroAddress }), /ZeroAddress/);
  await assert.rejects(launch({ metadata: toHex(new Uint8Array(24_001)) }), /BadMetadata/);
  const same = toHex(777n, { size: 32 });
  await launch({ salt: same });
  await assert.rejects(launch({ salt: same }));
});

test("metadata is stored on chain byte for byte", async () => {
  const bytes = new Uint8Array(24_000).map((_, i) => (i * 7) % 256);
  const { token, receipt } = await launch({ metadata: toHex(bytes) });
  console.log("launch gas with 24 KB metadata", receipt.gasUsed);
  assert.equal(await read("metadataOf", [token]), toHex(bytes));
  const { token: empty } = await launch();
  assert.equal(await read("metadataOf", [empty]), "0x");
});

test("listing is newest first and pages safely", async () => {
  const { token } = await launch({ name: "Last", symbol: "LAST" });
  const total = (await read("count")) as bigint;
  const all = (await read("latest", [0n, 1000n])) as { token: Address }[];
  assert.equal(BigInt(all.length), total);
  assert.equal(all[0].token, token);
  assert.equal(((await read("latest", [1n, 1n])) as { token: Address }[])[0].token, all[1].token);
  assert.deepEqual(await read("latest", [total, 5n]), []);
});
