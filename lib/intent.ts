/** The plain word named in a trade without a $: "buy bink", "swap 1 OKB to bink". */
const spent = (text: string) => text.match(/\b(?:to|into|for|buy|swap|trade|exchange|convert)\s+(?:the\s+|my\s+)?(?!(?:w?okb|usd[tcge]?|dollars?|to|into|for|the|my|a|an|some|token|coin)\b)([a-z][a-z0-9]{0,31})\b/i)?.[1] ?? "";

export type Intent =
  | { kind: "list"; sort: "latest" | "mcap" }
  | { kind: "quote"; amount: number; unit: "OKB" | "USD"; target: string }
  | { kind: "launch"; name: string; symbol: string }
  | { kind: "token"; target: string }
  | { kind: "sell"; target: string }
  | { kind: "wallet" }
  | { kind: "fees" }
  | { kind: "help" };

const ADDRESS = /0x[0-9a-f]{40}/i;
const TICKER = /\$([a-z][a-z0-9]{0,31})\b/i;

/** "newest" and "top" are resolved against live data by the caller. */
function target(text: string): string {
  const exact = text.match(ADDRESS)?.[0] ?? text.match(TICKER)?.[1];
  if (exact) return exact;
  if (/\b(newest|latest|new)\b/i.test(text)) return "newest";
  if (/\b(top|biggest|largest|trending)\b/i.test(text)) return "top";
  return text.match(/\bof\s+(?:the\s+)?([a-z0-9]{1,32})\b/i)?.[1] ?? "";
}

const HAN = /\p{Script=Han}/u;
const ASK_FIRST = "(?:请|帮我|给我|我想要?|我要|现在|来)*\\s*";
const ZH_WORDS: [RegExp, string][] = [
  [/我的\s*(钱包|余额|持仓|资产)|钱包里/g, " my wallet "],
  [/卖出|卖掉|出售|卖/g, " sell "],
  [/[换兑]成?/g, " swap to "],
  [/手续费|领取|收益|收入/g, " fees "],
  [/最新|最近|新币|新代币|刚发行/g, " newest "],
  [/热门|热点|最火|最大|最高|市值|排行/g, " top "],
];

/** Chinese has no spaces and puts words in another order, so read the amount and names here, then reuse the English rules. */
function fromChinese(text: string): Intent | string {
  const launch = text.match(new RegExp(`^${ASK_FIRST}(?:发行|发射(?!台)|创建|部署|发币|发一个|发个)(.*)$`, "s"));
  if (launch) {
    const symbol = launch[1].match(/(?:代码|符号|简称|ticker|symbol)\s*(?:是|为|叫|[:：])?\s*\$?([a-z0-9]{1,10})/i)?.[1] ?? launch[1].match(TICKER)?.[1] ?? "";
    const name = launch[1]
      .replace(/^\s*(?:一个|一枚|个)?\s*(?:新的?)?\s*(?:代币|币)?\s*(?:名字|名称)?\s*(?:叫做|叫|名为|是|为|[,，:：])?\s*/, "")
      .split(/[,，、。]|代码|符号|简称|ticker|symbol|\$/i)[0].replace(/\s*的\s*(?:代币|币)\s*$/, "").trim().slice(0, 32);
    return { kind: "launch", name, symbol: symbol.toUpperCase().slice(0, 10) };
  }
  const plain = ZH_WORDS.reduce((t, [zh, en]) => t.replace(zh, en), text);
  if (/买|购|换|兑/.test(text) && !/[换兑]\s*成?\s*(?:w?okb|usd|美)/i.test(text)) {
    const size = text.match(/(\$)?(\d+(?:\.\d+)?)\s*(okb|usd[tcge]?|美元|美金|刀)?/i);
    const pick = target(plain) || (plain.match(/(?:的|买入?|购买|[换兑]成?)\s*([a-z][a-z0-9]{0,31})\b(?!.*[a-z])/i)?.[1] ?? spent(plain));
    if (size && Number(size[2]) > 0) return { kind: "quote", amount: Number(size[2]), unit: size[1] || /usd|美|刀/i.test(size[3] ?? "") ? "USD" : "OKB", target: pick };
  }
  if (/买|购/.test(text) && target(plain)) return { kind: "quote", amount: 0, unit: "OKB", target: target(plain) };
  const sell = /\bsell\b/.test(plain) && !target(plain) && plain.match(/\b(?!sell\b)([a-z][a-z0-9]{0,31})\b/i);
  return sell ? { kind: "sell", target: sell[1] } : plain;
}

export function parseIntent(input: string): Intent {
  // "10$" means the same as "$10". A $ in front of a letter starts a ticker instead.
  let text = input.trim().replace(/(?<![\w$.])(\d+(?:\.\d+)?)\s?\$(?![a-z\d])/gi, "\$$$1");
  if (HAN.test(text)) {
    const read = fromChinese(text);
    if (typeof read !== "string") return read;
    text = read;
  }

  if (/^\s*(please\s+)?(launch|deploy|create)\b/i.test(text)) {
    const symbol = text.match(/\b(?:ticker|symbol)\s+\$?([a-z0-9]{1,10})\b/i)?.[1] ?? text.match(TICKER)?.[1] ?? "";
    const name =
      text
        .replace(/^\s*(please\s+)?(launch|deploy|create)\s+/i, "")
        .replace(/^(a\s+|new\s+)*(token|coin)?\s*(called|named)?\s*/i, "")
        .split(/,|\bticker\b|\bsymbol\b|\$/i)[0]
        .trim()
        .slice(0, 32);
    return { kind: "launch", name, symbol: symbol.toUpperCase().slice(0, 10) };
  }

  // Swapping into money is a sale; swapping anything else is a purchase.
  const swap = /\b(swap|trade|exchange|convert)\b/i.test(text);
  if (swap && /\b(?:to|for|into)\s+(?:w?okb|usd[tcge]?|dollars?)\b/i.test(text)) return { kind: "sell", target: target(text) || spent(text) };

  const buy = text.replace(ADDRESS, " ").match(/(?<![\w$.])(\$)?(\d+(?:\.\d+)?)\s*(w?okb|usd[tcge]?|dollars?)?(?![\w.]*\w)/i);
  if (buy && (swap || /\b(buy|quote|how many)\b/i.test(text))) {
    const amount = Number(buy[2]);
    const unit = buy[1] || /usd|dollar/i.test(buy[3] ?? "") ? "USD" : "OKB";
    if (amount > 0) return { kind: "quote", amount, unit, target: target(text) || spent(text) };
  }

  // No amount yet: the caller asks for one.
  if (swap || /\bbuy\b/i.test(text)) { const pick = target(text) || spent(text); if (pick) return { kind: "quote", amount: 0, unit: "OKB", target: pick }; }

  if (/\bsell\b/i.test(text)) return { kind: "sell", target: target(text) };
  if (/\b(fees?|claim|earned|earnings)\b/i.test(text)) return { kind: "fees" };
  if (/\b(my (wallet|bags?|balance|portfolio)|in my wallet)\b/i.test(text)) return { kind: "wallet" };

  const exact = text.match(ADDRESS)?.[0] ?? text.match(TICKER)?.[1];
  if (exact) return { kind: "token", target: exact };

  if (/\b(new|newest|latest|fresh|recent|launched)\b/i.test(text)) return { kind: "list", sort: "latest" };
  if (/\b(trending|top|biggest|largest|hot|market cap)\b/i.test(text)) return { kind: "list", sort: "mcap" };
  return { kind: "help" };
}
