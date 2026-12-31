import Link from "next/link";
import { T } from "@/components/Lang";
import { Empty, Page } from "@/components/ui";
export default function NotFound() {
  return <Page><Empty title="Nothing here" text="This page or token does not exist. Check the address, or search for the token by name."><Link href="/launches" className="btn btn-main"><T>Browse tokens</T></Link></Empty></Page>;
}
