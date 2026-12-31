import { titled } from "@/lib/serverLang";
import { Empty, Page, PageHead } from "@/components/ui";
export const generateMetadata = titled("Autopilot");
export default function Autopilot() {
  return (
    <Page>
      <PageHead eyebrow="Agent" title="Autopilot">Write a rule once and let Bink watch the chain for you, spending from a separate wallet with a daily cap you set.</PageHead>
      <Empty title="Coming soon" text="Autopilot is on its way. Until it opens, no rules run and no funds are requested." />
    </Page>
  );
}
