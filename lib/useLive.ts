"use client";
import { useEffect, useState } from "react";

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Could not load this right now.");
  return body as T;
}

/** Loads a URL and keeps it fresh. Old data stays on screen if a refresh fails. */
export function useLive<T>(url: string | null, initial: T | null = null, everyMs = 0) {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string }>({ url, data: initial, error: "" });

  useEffect(() => {
    if (!url) return;
    let live = true;
    const load = () => {
      if (document.hidden) return;
      getJson<T>(url).then(
        (data) => live && setState({ url, data, error: "" }),
        (e: Error) => live && setState((s) => ({ url, data: s.url === url ? s.data : null, error: e.message })),
      );
    };
    load();
    const timer = everyMs ? setInterval(load, everyMs) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [url, everyMs]);

  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : "", loading: Boolean(url) && (!current || (!state.data && !state.error)) };
}
