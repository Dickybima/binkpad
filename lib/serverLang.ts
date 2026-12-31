import "server-only";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, pickLang, translate, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  return pickLang(jar.get(LANG_COOKIE)?.value, head.get("accept-language"));
}

/** A page's generateMetadata, with its title in the reader's language. */
export const titled = (title: string, more: Metadata = {}) => async (): Promise<Metadata> => ({ title: translate(await getLang(), title), ...more });
