import { titled } from "@/lib/serverLang";
import { FeesView } from "@/components/Account";
export const generateMetadata = titled("Creator fees");
export default function Page() { return <FeesView />; }
