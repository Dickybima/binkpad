import { respond } from "@/lib/http";
import { getFees } from "@/lib/market";

export async function GET(_: Request, { params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  return respond(() => getFees(wallet));
}
