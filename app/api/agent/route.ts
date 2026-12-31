import { answer } from "@/lib/agent";
import { respond } from "@/lib/http";
import { MarketError } from "@/lib/market";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  return respond(async () => {
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 2000) throw new MarketError("prompt must be 1 to 2000 characters.", 400);
    return answer(prompt, typeof body.wallet === "string" ? body.wallet : "");
  });
}
