import { isAddress } from "@/lib/format";
import { metadata } from "@/lib/market";
import { decodeImage } from "@/lib/metadata";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const none = (cache: string) => new Response(null, { status: 404, headers: { "cache-control": cache } });
  if (!isAddress(token)) return none("no-store");
  try {
    const image = decodeImage((await metadata(token as `0x${string}`)).image);
    if (!image) return none("public, max-age=86400");
    return new Response(image.bytes as BodyInit, { headers: { "content-type": image.type, "cache-control": "public, max-age=31536000, immutable", "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" } });
  } catch {
    return none("no-store");
  }
}
