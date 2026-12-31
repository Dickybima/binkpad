import { titled } from "@/lib/serverLang";
import { Deploy } from "@/components/Deploy";
export const generateMetadata = titled("Deploy the launchpad", { robots: { index: false } });
export default function Page() { return <Deploy />; }
