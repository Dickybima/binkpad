import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { isAddress, short } from "@/lib/format";
import { getToken, metadata } from "@/lib/market";
import { decodeImage } from "@/lib/metadata";
import { officialStatus } from "@/lib/official";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A token on Bink, the launchpad on X Layer";

const asset = (name: string) => readFile(join(process.cwd(), "assets", name));
const url = (bytes: Buffer, type: string) => `data:${type};base64,${bytes.toString("base64")}`;
const clip = (text: string, max: number) => ([...text].length > max ? `${[...text].slice(0, max - 1).join("")}…` : text);

/** Logos are stored as WebP, which the image renderer cannot read. */
async function logo(address: string): Promise<string | null> {
  try {
    const image = decodeImage((await metadata(address as `0x${string}`)).image);
    return image && url(await sharp(image.bytes, { limitInputPixels: 16_000_000 }).resize(480, 480, { fit: "cover" }).png().toBuffer(), "image/png");
  } catch {
    return null;
  }
}

/** The picture X, Telegram and others show when a token page is shared. It leaves out the price, since they keep it for days. */
export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const token = isAddress(address) ? await getToken(address).then((d) => d.token, () => null) : null;
  const background = await asset("share-background.jpg");
  // Nothing to draw: the plain background, not kept for long in case the chain was only briefly unreachable.
  if (!token) return new Response(new Uint8Array(background), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=60" } });

  const [font, picture] = await Promise.all([asset("bricolage-grotesque-800.ttf"), logo(token.address)]);
  const name = clip(token.name, 22);
  const status = officialStatus(token);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", padding: "0 76px", color: "#f6f2e8", fontFamily: "Display", backgroundColor: "#060806" }}>
        <img src={url(background, "image/jpeg")} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
        <div style={{ display: "flex", flexDirection: "column", width: 600, marginRight: 48 }}>
          <div style={{ fontSize: name.length > 14 ? 66 : name.length > 9 ? 84 : 112, lineHeight: 1.05, letterSpacing: -2 }}>{name}</div>
          <div style={{ marginTop: 12, fontSize: 60, color: "#bcff2f" }}>{`$${clip(token.symbol, 12)}`}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 34, fontSize: 28, color: "#d5d1c5" }}>
            {status && <div style={{ display: "flex", marginRight: 18, padding: "6px 16px", borderRadius: 8, fontSize: 24, color: "#0b0b0d", backgroundColor: status === "official" ? "#bcff2f" : "#ff5d73" }}>{status === "official" ? "Official" : "Not official"}</div>}
            {short(token.address)}
          </div>
          <div style={{ marginTop: 14, fontSize: 28, color: "#d5d1c5" }}>www.binkpad.fun</div>
        </div>
        <div style={{ width: 400, height: 400, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 60, border: "3px solid #bcff2f", backgroundColor: "rgba(20,28,12,0.85)", boxShadow: "0 0 60px rgba(188,255,47,0.4)" }}>
          {picture ? <img src={picture} width={330} height={330} style={{ borderRadius: 36 }} alt="" /> : <div style={{ fontSize: 130, color: "#bcff2f" }}>{clip(token.symbol, 3)}</div>}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Display", data: font, weight: 800, style: "normal" }], headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
