export type Intent =
  | { kind: "list"; sort: "latest" | "mcap" | "graduating" | "graduated" }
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

export function parseIntent(input: string): Intent {
  const text = input.trim();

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

  const buy = text.match(/\b(?:buy|quote|for)\s+(\$)?(\d+(?:\.\d+)?)\s*(okb|usd|dollars?)?/i);
  if (buy && /\b(buy|quote|how many)\b/i.test(text)) {
    const amount = Number(buy[2]);
    const unit = buy[1] || /usd|dollar/i.test(buy[3] ?? "") ? "USD" : "OKB";
    if (amount > 0) return { kind: "quote", amount, unit, target: target(text) };
  }

  if (/\bsell\b/i.test(text)) return { kind: "sell", target: target(text) };
  if (/\b(fees?|claim|earned|earnings)\b/i.test(text)) return { kind: "fees" };
  if (/\b(my (wallet|bags?|balance|portfolio)|in my wallet)\b/i.test(text)) return { kind: "wallet" };

  const exact = text.match(ADDRESS)?.[0] ?? text.match(TICKER)?.[1];
  if (exact) return { kind: "token", target: exact };

  if (/\bgraduated\b/i.test(text)) return { kind: "list", sort: "graduated" };
  if (/\bgraduat/i.test(text)) return { kind: "list", sort: "graduating" };
  if (/\b(new|newest|latest|fresh|recent|launched)\b/i.test(text)) return { kind: "list", sort: "latest" };
  if (/\b(trending|top|biggest|largest|hot|market cap)\b/i.test(text)) return { kind: "list", sort: "mcap" };
  return { kind: "help" };
}
