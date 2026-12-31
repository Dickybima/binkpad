import { getLang, titled } from "@/lib/serverLang";
import { Page, PageHead } from "@/components/ui";
export const generateMetadata = titled("Terms of Service");
export default async function Terms() {
  if ((await getLang()) === "zh") return <TermsZh />;
  return <Page><PageHead eyebrow="Legal" title="Terms of Service" /><div className="docs max-w-3xl">
    <section><h2>What Bink is</h2><p>Bink is an interface to public contracts on X Layer: its own launchpad and Uniswap v4. You approve every transaction from your own wallet, or from one that Privy makes for you when you sign in by email. Bink does not hold your funds and cannot reverse a transaction.</p></section>
    <section><h2>No advice</h2><p>Nothing here is financial, legal or tax advice. Tokens are volatile and can lose all their value. Decisions you make with this information are your own.</p></section>
    <section><h2>Listed tokens</h2><p>Tokens are created by the people who launch them. Names, logos, descriptions and links come from their creators and are not checked by Bink.</p></section>
    <section><h2>Fees</h2><p>Bink does not charge for launching a token. Each trade pays the fee its creator chose, from 1% to 10%. The creator receives 80% of it and Bink 20%, both in the currency the token is paired with. Network fees are separate.</p></section>
    <section><h2>Smart contract risk</h2><p>The launchpad contract has not had an independent audit. Contracts can contain bugs, and losses may be permanent. Stablecoins and wrapped assets used as pairs are run by their issuers, who can freeze them.</p></section>
    <section><h2>Accuracy and availability</h2><p>Prices, quotes and balances come from outside services and may be late, wrong or missing. Bink is provided as is, without warranties.</p></section>
    <section><h2>Fair use</h2><p>Do not use Bink to break the law, disrupt the service or mislead other people.</p></section>
  </div></Page>;
}

function TermsZh() {
  return <Page><PageHead eyebrow="Legal" title="Terms of Service">如中文版与英文版有出入，以英文版为准。</PageHead><div className="docs max-w-3xl">
    <section><h2>Bink 是什么</h2><p>Bink 是访问 X Layer 公开合约的界面，包括 Bink 自己的发射台和 Uniswap v4。每笔交易都由你用自己的钱包确认，或用你以邮箱登录时 Privy 为你创建的钱包确认。Bink 不持有你的资金，也无法撤销交易。</p></section>
    <section><h2>不构成建议</h2><p>本站任何内容都不构成财务、法律或税务建议。代币波动剧烈，价值可能归零。你根据这些信息作出的决定由你自己负责。</p></section>
    <section><h2>上架代币</h2><p>代币由发行者自行创建。名称、图标、简介和链接均来自创建者，Bink 不作核实。</p></section>
    <section><h2>费用</h2><p>Bink 不收取代币发行费用。每笔交易按创建者选择的费率收取手续费，范围为 1% 到 10%。其中创建者获得 80%，Bink 获得 20%，均以该代币的配对币种支付。网络费用另计。</p></section>
    <section><h2>智能合约风险</h2><p>发射台合约尚未经过独立审计。合约可能存在漏洞，损失可能无法挽回。用作配对的稳定币和包装资产由其发行方管理，发行方可能冻结这些资产。</p></section>
    <section><h2>准确性与可用性</h2><p>价格、报价和余额来自外部服务，可能延迟、出错或缺失。Bink 按现状提供，不作任何保证。</p></section>
    <section><h2>合理使用</h2><p>请勿利用 Bink 违反法律、干扰服务或误导他人。</p></section>
  </div></Page>;
}
