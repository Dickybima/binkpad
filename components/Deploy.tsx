"use client";
import { useState } from "react";
import { encodeDeployData, type Address, type Hex } from "viem";
import artifact from "@/contracts/BinkLaunchpad.json";
import { CHAIN, LAUNCHPAD } from "@/lib/config";
import { isAddress } from "@/lib/format";
import { POOL_MANAGER } from "@/lib/uniswap";
import { Gate, Note, Page, PageHead } from "./ui";
import { useWallet } from "./Wallet";

/** Owner tool: puts the launchpad contract on chain from the owner's own wallet. */
export function Deploy() {
  const { address, send } = useWallet();
  const [treasury, setTreasury] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [created, setCreated] = useState("");
  const to = treasury || address;

  async function go() {
    setBusy(true);
    setNote("Confirm the deployment in your wallet");
    try {
      const data = encodeDeployData({ abi: artifact.abi, bytecode: artifact.bytecode as Hex, args: [POOL_MANAGER, to as Address] });
      const receipt = await send({ data });
      setCreated(receipt.contractAddress ?? "");
      setNote("");
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHead eyebrow="Owner" title="Deploy the launchpad">Creates the Bink launchpad contract on {CHAIN.name} from your wallet. You do this once.</PageHead>
      {LAUNCHPAD && <div className="mb-6"><Note>This site already uses the launchpad at <code className="break-all">{LAUNCHPAD}</code>. Deploying again creates a separate, empty one.</Note></div>}
      {!address ? <Gate title="Sign in to deploy" text="Use the wallet that should pay the network fee." /> : created ? (
        <section className="panel p-6"><h2 className="text-2xl">Deployed</h2><p className="mt-3 text-sm text-muted">Set this in your hosting settings, then redeploy the site:</p><pre className="mt-3 overflow-x-auto rounded-md bg-panel2 p-4 text-sm"><code>NEXT_PUBLIC_LAUNCHPAD={created}</code></pre></section>
      ) : (
        <section className="panel max-w-xl p-6">
          <label className="block"><span className="eyebrow">Treasury</span><input className="field mt-1.5 font-mono" placeholder={address} value={treasury} disabled={busy} onChange={(e) => setTreasury(e.target.value.trim())} /></label>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">Receives 20% of all trading fees. Leave empty to use your own wallet. Only the treasury itself can hand this over later.</p>
          <button onClick={go} disabled={busy || !isAddress(to)} className="btn btn-main mt-5 w-full">{busy ? "Working…" : "Deploy contract"}</button>
          <p role="status" className="mt-3 text-sm text-muted">{note}</p>
        </section>
      )}
    </Page>
  );
}
