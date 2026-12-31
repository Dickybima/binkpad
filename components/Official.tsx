"use client";
import type { Token } from "@/lib/types";
import { officialStatus } from "@/lib/official";
import { useT } from "./Lang";

/** Tells Bink's own token apart from others that use its name. */
export function Official({ t }: { t: Token }) {
  const tr = useT();
  const status = officialStatus(t);
  if (!status) return null;
  return <span className={`mr-1.5 inline-block shrink-0 whitespace-nowrap rounded-[3px] px-1.5 py-0.5 align-middle font-mono text-[0.62rem] font-bold uppercase leading-none no-underline ${status === "official" ? "bg-acid text-bg" : "bg-down text-bg"}`}>{tr(status === "official" ? "Official" : "Not official")}</span>;
}
