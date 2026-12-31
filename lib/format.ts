export function usd(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return price(n);
}

/** Four significant digits without scientific notation, for sub-dollar prices. */
export function price(n: number | null): string {
  if (n === null || !Number.isFinite(n) || n < 0) return "n/a";
  if (n === 0) return "$0";
  if (n >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const places = Math.min(20, 3 - Math.floor(Math.log10(n)));
  return `$${n.toFixed(places).replace(/0+$/, "").replace(/\.$/, "")}`;
}

export function amount(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(2)}K`;
  if (n === 0) return "0";
  // Six significant digits, never in scientific notation: 0.00000019 BTC must stay readable.
  const places = Math.min(18, Math.max(0, 5 - Math.floor(Math.log10(Math.abs(n)))));
  return n.toFixed(places).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

/** A number as plain decimal text that fits a currency's decimals, for amounts sent to the chain. */
export function plain(n: number, decimals: number): string {
  return n.toFixed(Math.min(decimals, 9)).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export const count = (n: number) => n.toLocaleString("en-US");
export const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

export function ago(ts: number, now = Date.now() / 1000): string {
  const s = Math.max(0, now - ts);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** Token metadata is written by strangers, so only plain web links may become an href. */
export function safeUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

export const isAddress = (v: string) => /^0x[0-9a-fA-F]{40}$/.test(v);

/** Base units to a display number. Goes through BigInt so large balances keep their magnitude. */
export function units(raw: string | bigint, decimals = 18): number {
  const v = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  return Number(v / base) + Number(v % base) / Number(base);
}
