import { titled } from "@/lib/serverLang";
import { LaunchForm } from "@/components/LaunchForm";
export const generateMetadata = titled("Launch a token");
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return <LaunchForm name={text(p.name).slice(0, 32)} symbol={text(p.symbol).replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 10)} />;
}
