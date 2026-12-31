import { okbOpen } from "@/lib/market";
import { titled } from "@/lib/serverLang";
import { LaunchForm } from "@/components/LaunchForm";
export const generateMetadata = titled("Launch a token");
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [p, open] = await Promise.all([searchParams, okbOpen().catch(() => false)]);
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return <LaunchForm okbOpen={open} name={text(p.name).slice(0, 32)} symbol={text(p.symbol).replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 10)} />;
}
