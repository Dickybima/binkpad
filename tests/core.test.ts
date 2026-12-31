import assert from "node:assert/strict";
import { test } from "node:test";
import { candles } from "../lib/candles.ts";
import { price, safeUrl, units, usd } from "../lib/format.ts";
import { decodeBalances, encodeBalances } from "../lib/multicall.ts";
import { decodeImage, decodeMetadata, encodeMetadata } from "../lib/metadata.ts";
import { memo } from "../lib/memo.ts";
import { progress } from "../lib/launchpad.ts";
import { readQuote } from "../lib/uniswap.ts";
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
    ["Buy 1 OKB of the top token", { kind: "quote", amount: 1, unit: "OKB", target: "top" }],
    ["Buy 0.5 OKB of the newest token", { kind: "quote", amount: 0.5, unit: "OKB", target: "newest" }],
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
  assert.deepEqual(parseIntent("How many $MCAT do I get for 1 OKB?"), { kind: "quote", amount: 1, unit: "OKB", target: "MCAT" });
  assert.deepEqual(parseIntent("buy 2 okb of blob"), { kind: "quote", amount: 2, unit: "OKB", target: "blob" });
  assert.deepEqual(parseIntent("Sell 50% of my $DOG"), { kind: "sell", target: "DOG" });
  assert.deepEqual(parseIntent("hello"), { kind: "help" });
});

test("candles open at the previous close and split by step", () => {
  const trade = (timestamp: number, okb: number) => ({ side: "buy" as const, trader: "", txHash: "", tokens: 1, okb, timestamp });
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

test("metadata round trips, and hostile metadata is neutralised", () => {
  const m = { description: "Hai 🐱", image: "data:image/webp;base64,AAAA", socials: { website: "https://a.test/" } };
  assert.deepEqual(decodeMetadata(encodeMetadata(m)), m);
  const bad = decodeMetadata(`0x${Buffer.from(JSON.stringify({ description: 5, website: "javascript:alert(1)", twitter: {} })).toString("hex")}`);
  assert.deepEqual(bad, { description: "", image: "", socials: {} });
  for (const junk of ["0x", "0xff00", "0x6e756c6c"] as const) assert.deepEqual(decodeMetadata(junk).socials, {});
  assert.equal(decodeImage("data:image/svg+xml;base64,AAAA"), null);
  assert.equal(decodeImage("https://a.test/x.png"), null);
  assert.equal(decodeImage(m.image)?.type, "image/webp");
});

test("graduation progress runs from the opening price to the line", () => {
  assert.equal(progress(1.0001 ** -177_200), 0);
  assert.equal(progress(1.0001 ** -140_400), 100);
  assert.equal(progress(0), 0);
  assert.equal(progress(1), 100);
});

test("only the router's own too-little-received error is read as a quote", () => {
  const w = (n: number) => n.toString(16).padStart(64, "0");
  assert.equal(readQuote(`0x8b063d73${w(9)}${w(5)}`), 5n);
  assert.equal(readQuote(`0x12345678${w(9)}${w(5)}`), null);
  assert.equal(readQuote(undefined), null);
});

test("memo shares results, expires them, and does not keep failures", async () => {
  let n = 0;
  const next = async () => ++n;
  assert.deepEqual(await Promise.all([memo("a", 0.05, next), memo("a", 0.05, next)]), [1, 1]);
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(await memo("a", 0.05, next), 2);
  await assert.rejects(memo("b", 9, async () => { throw new Error("x"); }));
  assert.equal(await memo("b", 9, next), 3);
});
