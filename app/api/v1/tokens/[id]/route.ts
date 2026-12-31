import { respond } from "@/lib/http";
import { getToken } from "@/lib/market";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond(() => getToken(id.slice(0, 64)));
}
