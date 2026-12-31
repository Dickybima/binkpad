"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useState } from "react";
import { LANG_COOKIE, translate, type Lang } from "@/lib/i18n";

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

export function LangProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, set] = useState(initial);
  const router = useRouter();
  const setLang = useCallback((next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    set(next);
    // Titles and the long pages are written on the server.
    router.refresh();
  }, [router]);
  return <LangContext value={{ lang, setLang }}>{children}</LangContext>;
}

export const useLang = () => useContext(LangContext).lang;

/** Translates English text into the reader's language, or returns it unchanged. */
export function useT() {
  const { lang } = useContext(LangContext);
  return useCallback((text: string) => translate(lang, text), [lang]);
}

/** Same, for text that may sit among elements. Only plain text is translated. */
export function useNode() {
  const tr = useT();
  return (node: React.ReactNode): React.ReactNode => {
    const parts = (Array.isArray(node) ? node : [node]).filter((p) => p !== false && p !== null && p !== undefined);
    return parts.length && parts.every((p) => typeof p === "string" || typeof p === "number") ? tr(parts.join("")) : node;
  };
}

export function T({ children }: { children: React.ReactNode }) {
  return useNode()(children);
}

const NAMES: [Lang, string, string][] = [["en", "EN", "English"], ["zh", "中文", "中文"]];

export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useContext(LangContext);
  return (
    <div role="group" aria-label="Language / 语言" className={`flex gap-0.5 rounded-md border border-line bg-panel2 p-0.5 ${className}`}>
      {NAMES.map(([id, text, name]) => (
        <button key={id} lang={id === "zh" ? "zh-CN" : "en"} aria-label={name} aria-pressed={lang === id} onClick={() => setLang(id)}
          className={`flex-1 whitespace-nowrap rounded-[3px] px-2.5 py-1.5 text-xs font-semibold ${lang === id ? "bg-acid text-bg" : "text-muted hover:text-fg"}`}>{text}</button>
      ))}
    </div>
  );
}
