import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Page, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "API Keys" };
export default function Keys() {
  return (
    <Page>
      <PageHead eyebrow="Developers" title="API keys">Keys will unlock the agent and launch endpoints.</PageHead>
      <Empty title="You do not need a key today" text="The market data endpoints are open to everyone. Keys arrive together with the endpoints that act for a wallet."><Link href="/docs#api" className="btn btn-main">Read the API docs</Link></Empty>
    </Page>
  );
}
