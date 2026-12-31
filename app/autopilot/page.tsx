import type { Metadata } from "next";
import { Empty, Page, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Autopilot" };
export default function Autopilot() {
  return (
    <Page>
      <PageHead eyebrow="Agent" title="Autopilot">Write a rule once and let Bink watch the chain for you, spending from a separate wallet with a daily cap you set.</PageHead>
      <Empty title="Autopilot is not open yet" text="It needs live swaps and its own wallet infrastructure first. Until then, no rules run and no funds are requested." />
    </Page>
  );
}
