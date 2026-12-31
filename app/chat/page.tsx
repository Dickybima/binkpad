import { titled } from "@/lib/serverLang";
import { Chat } from "@/components/Chat";

export const generateMetadata = titled("Chat");

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return <Chat first={typeof q === "string" ? q.slice(0, 2000) : ""} />;
}
