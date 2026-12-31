import { zh } from "./zh.ts";

export type Lang = "en" | "zh";
export const LANG_COOKIE = "bink.lang";

/** The reader's saved choice, or the first language their browser asks for that the site has. */
export function pickLang(saved: string | undefined, accept: string | null): Lang {
  if (saved === "en" || saved === "zh") return saved;
  const first = (accept ?? "").toLowerCase().split(",").map((part) => part.trim().slice(0, 2)).find((l) => l === "en" || l === "zh");
  return first === "zh" ? "zh" : "en";
}

/**
 * English is the key. Keys may hold {name} for a value copied as is, or {=name} for one that is
 * translated too, so messages built elsewhere (errors, wallet steps, chat replies) work unchanged.
 */
const patterns = Object.entries(zh).filter(([en]) => /\{=?\w+\}/.test(en))
  .map(([en, to]) => ({ to, size: en.replace(/\{=?\w+\}/g, "").length, test: new RegExp(`^${en.split(/(\{=?\w+\})/).map((part) => (/^\{=?\w+\}$/.test(part) ? `(?<${part.replace(/\W/g, "")}>.+?)` : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("")}$`, "s"), deep: new Set([...en.matchAll(/\{=(\w+)\}/g)].map((m) => m[1])) }))
  // A prefix before another message comes off first, then the most specific wording wins.
  .sort((a, b) => Number(b.deep.has("rest")) - Number(a.deep.has("rest")) || b.size - a.size);

export function translate(lang: Lang, text: string): string {
  if (lang === "en" || !text) return text;
  if (Object.hasOwn(zh, text)) return zh[text];
  for (const p of patterns) {
    const found = p.test.exec(text)?.groups;
    if (found) return p.to.replace(/\{(\w+)\}/g, (_, k) => (p.deep.has(k) ? translate(lang, found[k]) : found[k]));
  }
  return text;
}
