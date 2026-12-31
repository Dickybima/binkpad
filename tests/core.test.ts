import assert from "node:assert/strict";
import { test } from "node:test";
import { candles } from "../lib/candles.ts";
import { price, safeUrl, units, usd } from "../lib/format.ts";
import { decodeBalances, encodeBalances } from "../lib/multicall.ts";
import { parseIntent } from "../lib/intent.ts";

test("prices keep four significant digits without exponents", () => {
  assert.equal(price(0.0007721423), "$0.0007721");
  assert.equal(price(0.00000002049), "$0.00000002049");
  assert.equal(usd(8900741.4), "$8.90M");
  assert.equal(usd(0), "$0");
});

test("token links only allow web protocols", () => {
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("not a url"), "");
  assert.equal(safeUrl("https://x.com/a"), "https://x.com/a");
});

test("units keeps large and fractional balances", () => {
  assert.equal(units("1000000000000000000000000000"), 1e9);
  assert.equal(units("358682374703099450"), 0.35868237470309945);
});

test("agent understands every prompt suggested in the interface", () => {
  const cases: [string, object][] = [
    ["What's trending today?", { kind: "list", sort: "mcap" }],
    ["What's trending on the launchpad right now?", { kind: "list", sort: "mcap" }],
    ["Buy 1 HYPE of the top token", { kind: "quote", amount: 1, unit: "HYPE", target: "top" }],
    ["Buy 0.5 HYPE of the newest token", { kind: "quote", amount: 0.5, unit: "HYPE", target: "newest" }],
    ["Launch Moon Cat, ticker MCAT", { kind: "launch", name: "Moon Cat", symbol: "MCAT" }],
    ["Launch a token called Moon Cat, ticker MCAT", { kind: "launch", name: "Moon Cat", symbol: "MCAT" }],
    ["How much can I claim in fees?", { kind: "fees" }],
    ["What's in my wallet?", { kind: "wallet" }],
    ["Show the tokens closest to graduating", { kind: "list", sort: "graduating" }],
    ["How is $BLOB doing?", { kind: "token", target: "BLOB" }],
  ];
  for (const [prompt, want] of cases) assert.deepEqual(parseIntent(prompt), want, prompt);
});

test("agent handles dollar buys, implicit tickers and nonsense", () => {
  assert.deepEqual(parseIntent("Buy $20 of $MCAT"), { kind: "quote", amount: 20, unit: "USD", target: "MCAT" });
  assert.deepEqual(parseIntent("How many $MCAT do I get for 1 HYPE?"), { kind: "quote", amount: 1, unit: "HYPE", target: "MCAT" });
  assert.deepEqual(parseIntent("buy 2 hype of blob"), { kind: "quote", amount: 2, unit: "HYPE", target: "blob" });
  assert.deepEqual(parseIntent("Sell 50% of my $DOG"), { kind: "sell" });
  assert.deepEqual(parseIntent("hello"), { kind: "help" });
});

test("candles open at the previous close and split by step", () => {
  const trade = (timestamp: number, quote: number) => ({ side: "buy" as const, trader: "", txHash: "", tokens: 1, quote, timestamp });
  assert.deepEqual(candles([trade(70, 4), trade(10, 2), trade(5, 1)], 60, 10), [
    { t: 0, o: 10, h: 20, l: 10, c: 20 },
    { t: 60, o: 20, h: 40, l: 20, c: 40 },
  ]);
});

test("a failed balance read decodes as null, not zero", () => {
  const w = (n: bigint | number) => n.toString(16).padStart(64, "0");
  const ok = w(1) + w(0x40) + w(32) + w(5n * 10n ** 18n);
  const failed = w(0) + w(0x40) + w(0);
  assert.deepEqual(decodeBalances(`0x${w(0x20)}${w(2)}${w(0x40)}${w(0x40 + 128)}${ok}${failed}`), [5, null]);
  const a = `0x${"11".repeat(20)}`;
  assert.equal(encodeBalances(a, [a, a]).length, 2 + 8 + 64 * (2 + 3 + 3 * 6));
});
