import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { candles, defaultView, firstShown, pan, zoom } from "../lib/candles.ts";
import { amount, plain, price, safeUrl, units, usd } from "../lib/format.ts";
import { decodeBalances, encodeBalances } from "../lib/multicall.ts";
import { decodeImage, decodeMetadata, encodeMetadata } from "../lib/metadata.ts";
import { memo } from "../lib/memo.ts";
import { readQuote } from "../lib/uniswap.ts";
import { officialStatus, OFFICIAL_TOKEN } from "../lib/official.ts";
import { readSwap, SWAP_TOPIC } from "../lib/swaps.ts";
import { parseIntent } from "../lib/intent.ts";
import { pickLang, translate } from "../lib/i18n.ts";
import { zh as zhText } from "../lib/zh.ts";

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
    ["Launch Binkpad, ticker BINK", { kind: "launch", name: "Binkpad", symbol: "BINK" }],
    ["Launch a token called Binkpad, ticker BINK", { kind: "launch", name: "Binkpad", symbol: "BINK" }],
    ["How much can I claim in fees?", { kind: "fees" }],
    ["What's in my wallet?", { kind: "wallet" }],
    ["Show me the newest tokens", { kind: "list", sort: "latest" }],
    ["How is $BINK doing?", { kind: "token", target: "BINK" }],
  ];
  for (const [prompt, want] of cases) assert.deepEqual(parseIntent(prompt), want, prompt);
});

test("agent handles dollar buys, implicit tickers and nonsense", () => {
  assert.deepEqual(parseIntent("Buy $20 of $BINK"), { kind: "quote", amount: 20, unit: "USD", target: "BINK" });
  assert.deepEqual(parseIntent("How many $BINK do I get for 1 OKB?"), { kind: "quote", amount: 1, unit: "OKB", target: "BINK" });
  assert.deepEqual(parseIntent("buy 2 okb of blob"), { kind: "quote", amount: 2, unit: "OKB", target: "blob" });
  assert.deepEqual(parseIntent("Sell 50% of my $DOG"), { kind: "sell", target: "DOG" });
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

test("tiny amounts never turn into scientific notation", () => {
  assert.equal(amount(0.00000019), "0.00000019");
  assert.equal(amount(0.5), "0.5");
  assert.equal(amount(120), "120");
  assert.equal(amount(0), "0");
  assert.equal(plain(5 / 51178, 8), "0.0000977");
  assert.equal(plain(100, 6), "100");
  assert.equal(plain(0.0000001, 18), "0.0000001");
});

test("only one token is the official $BINK", () => {
  const other = "0xEa9B26f0d3FC27b52D7EB5dFc334cD104202149F";
  const status = (name: string, symbol: string, address: string) => officialStatus({ name, symbol, address });
  assert.equal(status("BinkPad", "BINK", OFFICIAL_TOKEN), "official");
  assert.equal(status("BinkPad", "BINK", OFFICIAL_TOKEN.toLowerCase()), "official");
  for (const [name, symbol] of [["Binkpad", "BINK"], ["Moon", "bink"], ["B.I.N.K", "X"], ["Official Bink", "OB"], ["\uFF22\uFF29\uFF2E\uFF2B", "Y"]]) assert.equal(status(name, symbol, other), "copy", name);
  for (const name of ["Blink", "Binky", "Moon Cat"]) assert.equal(status(name, "ABC", other), null, name);
});

test("chart zoom keeps the candle under the pointer and stays in range", () => {
  const v = defaultView(200);
  assert.deepEqual(v, { count: 60, back: 0 });
  assert.equal(firstShown(200, v), 140);
  const mid = pan(200, v, 50);
  const near = zoom(200, mid, 0.5, 0.5);
  assert.equal(near.count, 30);
  assert.equal(firstShown(200, mid) + 30, firstShown(200, near) + 15);
  assert.equal(pan(200, v, -10).back, 0);
  assert.equal(firstShown(200, pan(200, v, 9999)), 0);
  assert.equal(zoom(200, v, 0.0001).count, 8);
  assert.deepEqual(zoom(200, mid, 1000, 0.3), { count: 200, back: 0 });
  assert.equal(firstShown(3, defaultView(3)), 0);
});

test("swap logs read as buys and sells in the pair currency", () => {
  assert.equal(SWAP_TOPIC, "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f");
  const word = (n: bigint) => BigInt.asUintN(256, n).toString(16).padStart(64, "0");
  const id = `0x${"ab".repeat(32)}` as const;
  const log = (quote: bigint, tokens: bigint) => ({ topics: [SWAP_TOPIC, id, `0x${"0".repeat(64)}` as const], data: `0x${[quote, tokens, 1n, 1n, 0n, 0n].map(word).join("")}` as const, blockNumber: "0x1" as const, transactionHash: id });
  assert.deepEqual(readSwap(log(-5_000_000n, 2n * 10n ** 18n), 6), { pool: id, side: "buy", quote: 5, tokens: 2 });
  assert.deepEqual(readSwap(log(3n * 10n ** 18n, -(10n ** 18n)), 18), { pool: id, side: "sell", quote: 3, tokens: 1 });
});

test("Chinese requests mean the same as English ones", () => {
  const same: [string, string][] = [
    ["今天有哪些热门代币？", "What's trending today?"], ["看看最新的代币", "Show me the newest tokens"], ["现在发射台上有哪些热门代币？", "What's trending on the launchpad right now?"],
    ["用 1 OKB 买市值最高的代币", "Buy 1 OKB of the top token"], ["用 0.5 OKB 买最新的代币", "Buy 0.5 OKB of the newest token"], ["买 20 美元的 $BINK", "Buy $20 of $BINK"], ["用1okb买$BINK", "Buy 1 OKB of $BINK"], ["买20美元的BINK", "Buy $20 of BINK"],
    ["发行 Binkpad，代码 BINK", "Launch Binkpad, ticker BINK"], ["发行一个叫 Binkpad 的代币，代码 BINK", "Launch a token called Binkpad, ticker BINK"], ["帮我发行一个叫Binkpad的代币，代码是BINK", "Launch Binkpad, ticker BINK"],
    ["我能领取多少手续费？", "How much can I claim in fees?"], ["我能领取多少创作者手续费？", "How much can I claim in creator fees?"], ["我的钱包里有什么？", "What's in my wallet?"],
    ["卖出我的 $BINK", "Sell my $BINK"], ["$BINK 怎么样？", "How is $BINK doing?"], ["你好", "hello"],
  ];
  for (const [zh, en] of same) assert.deepEqual(parseIntent(zh), parseIntent(en), zh);
  assert.deepEqual(parseIntent("发行 猫咪币，代码 CAT"), { kind: "launch", name: "猫咪币", symbol: "CAT" });
  assert.deepEqual(parseIntent("卖掉 BINK"), { kind: "sell", target: "BINK" });
});

test("messages made elsewhere are translated with their values", () => {
  assert.equal(translate("zh", "Not enough WOKB in this wallet."), "此钱包中的 WOKB 不足。");
  assert.equal(translate("zh", "The X profile URL must start with https://"), "X 主页链接必须以 https:// 开头");
  assert.equal(translate("zh", "Launched 5m ago"), "发行于 5 分钟前");
  const reply = translate("zh", "Careful: this uses the Bink name but it is not Bink's token. Trade trades at $1, up 5.0% in 24 hours. Market cap $1.00K, 24 hour volume n/a. Launched 5m ago. Tickers are not unique, so check the contract address before acting.");
  assert.equal(reply, "注意：它使用了 Bink 的名称，但不是 Bink 的代币。Trade 当前价格 $1，24 小时上涨 5.0%。市值 $1.00K，24 小时成交量 暂无。发行于 5 分钟前。代码可能重复，操作前请核对合约地址。");
  assert.equal(translate("zh", "Moon Cat"), "Moon Cat");
  assert.equal(translate("en", "Sign in"), "Sign in");
  assert.equal(pickLang(undefined, "zh-TW,zh;q=0.9,en;q=0.8"), "zh");
  assert.equal(pickLang(undefined, "id-ID,id;q=0.9,en;q=0.8"), "en");
  assert.equal(pickLang("en", "zh-CN"), "en");
});

test("every message and chat reply in lib has a Chinese version, with the same values", () => {
  for (const [en, zh] of Object.entries(zhText)) {
    const names = (s: string) => new Set([...s.matchAll(/\{=?(\w+)\}/g)].map((m) => m[1]));
    assert.deepEqual([...names(zh)].sort(), [...names(en)].sort(), en);
  }
  const missing: string[] = [];
  for (const file of ["lib/actions.ts", "lib/agent.ts", "lib/chain.ts", "lib/logoFile.ts", "lib/rpc.ts", "lib/market.ts", "lib/useLive.ts", "components/Wallet.tsx", "components/Trade.tsx", "components/LaunchForm.tsx", "components/Account.tsx", "components/Burn.tsx"]) {
    const code = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    for (const m of code.matchAll(/(?:Error\(|say\(|setNote\(|setState\(|tr\(|text: |label: )(?:[^"`\n?]*\? )?("[^"\n]+"|`[^`\n]+`)/g)) {
      const text = m[1].slice(1, -1).replace("${side}", "buy").replace("${caution(t)}", "").replace("${change}", "").replace(/token\$\{f\.tokens.*?"s"\}/, "tokens").replace(/\$\{CHAIN\.name\}/g, "X Layer").replace(/\$\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, "X");
      if (!text.includes("≈") && translate("zh", text) === text) missing.push(`${file}: ${text}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("swap requests read the amount as written, and 10$ is never 10 OKB", () => {
  const buy = (amount: number, unit: "OKB" | "USD") => ({ kind: "quote", amount, unit, target: "bink" });
  for (const q of ["swap $bink 10$", "swap 10$ to $bink", "swap $10 to bink", "buy $bink 10$", "buy 10$ of $bink", "buy 10 $ of $bink", "buy 10$ $bink", "buy bink 10$", "buy bink for 10 usdt", "swap 10 usdt for bink", "买 $bink 10$", "用10$买bink", "用 10 美元换 bink"]) assert.deepEqual(parseIntent(q), buy(10, "USD"), q);
  for (const q of ["swap 1.5 okb to bink", "swap 1.5 WOKB into $bink", "buy 1.5 okb of $bink", "用 1.5 OKB 换成 $bink"]) assert.deepEqual(parseIntent(q), buy(1.5, "OKB"), q);
  for (const q of ["swap $bink to okb", "swap 100 $bink to usdt", "swap my bink to okb", "sell $bink"]) assert.deepEqual(parseIntent(q), { kind: "sell", target: "bink" }, q);
  assert.equal(parseIntent("buy $10 of 0x1111111111111111111111111111111111111111").kind, "quote");
  assert.deepEqual(parseIntent("把 $bink 换成 OKB"), { kind: "sell", target: "bink" });
});

test("a trade without an amount asks for one", () => {
  for (const q of ["swap $bink", "buy $bink", "buy bink", "买 $bink"]) assert.deepEqual(parseIntent(q), { kind: "quote", amount: 0, unit: "OKB", target: "bink" }, q);
});
