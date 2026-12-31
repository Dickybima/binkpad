import { hexToBytes, stringToHex, type Hex } from "viem";
import { safeUrl } from "./format.ts";
import type { Socials } from "./types.ts";

export const SOCIAL_KEYS = ["twitter", "telegram", "website", "discord", "farcaster"] as const;
export type Metadata = { description: string; image: string; socials: Socials };

export function encodeMetadata(m: Metadata): Hex {
  return stringToHex(JSON.stringify({ description: m.description || undefined, image: m.image || undefined, ...m.socials }));
}

/** Anyone can launch with any bytes, so everything read back is checked. */
export function decodeMetadata(hex: Hex): Metadata {
  const out: Metadata = { description: "", image: "", socials: {} };
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(hexToBytes(hex)));
  } catch {
    return out;
  }
  if (!raw || typeof raw !== "object") return out;
  const o = raw as Record<string, unknown>;
  if (typeof o.description === "string") out.description = o.description.slice(0, 500);
  if (typeof o.image === "string") out.image = o.image;
  for (const key of SOCIAL_KEYS) {
    const url = safeUrl(o[key]);
    if (url) out.socials[key] = url;
  }
  return out;
}

/** Only raster images are served back. SVG could carry scripts. */
export function decodeImage(uri: string): { type: string; bytes: Uint8Array } | null {
  const m = /^data:(image\/(?:webp|png|jpeg|gif));base64,([A-Za-z0-9+/=]+)$/.exec(uri);
  if (!m) return null;
  try {
    return { type: m[1], bytes: Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)) };
  } catch {
    return null;
  }
}
