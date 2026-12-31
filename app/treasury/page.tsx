import { titled } from "@/lib/serverLang";
import { TreasuryView } from "@/components/Treasury";
export const generateMetadata = titled("Treasury", { robots: { index: false } });
export default function Page() { return <TreasuryView />; }
