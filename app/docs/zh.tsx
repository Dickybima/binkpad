import Link from "next/link";
import { Note } from "@/components/ui";
import { CHAIN, X_URL } from "@/lib/config";
import { OFFICIAL_TOKEN, OFFICIAL_WALLET } from "@/lib/official";
import { Table, type Section } from "./parts";

/** Chinese version of the sections in page.tsx. Keep the two in step. */
export const SECTIONS_ZH: Section[] = [
  { group: "入门", id: "intro", title: "简介", body: <>
    <p>Bink 是 {CHAIN.name} 上以聊天为核心的代币发射台。每个代币都有自己的流动性池，可与 OKB、USDG、USDC、USDe、USDT、xETH、xBTC 或 xSOL 配对。</p>
    <Table head={["页面", "现在能做什么"]} rows={[
      [<Link key="1" href="/chat" className="link">聊天</Link>, "列出代币、查询单个代币，直接在聊天中买卖，并准备发行。"],
      [<Link key="2" href="/launches" className="link">发现</Link>, "浏览和搜索在 Bink 上发行的代币。"],
      [<Link key="3" href="/trade" className="link">交易</Link>, "以固定金额两步买入。"],
      [<Link key="4" href="/portfolio" className="link">钱包</Link>, "查看已连接钱包的 OKB 和代币余额。"],
      [<Link key="5" href="/fees" className="link">创作者收益</Link>, "查看并领取你的代币赚到的收益。"],
    ]} />
    <Note>自动驾驶即将推出。</Note></> },
  { group: "入门", id: "wallets", title: "登录", body: <>
    <p>你可以连接 OKX Wallet、MetaMask 或 Rabby 等钱包，也可以用手机钱包扫码。连接只会共享你的地址，不会共享其他信息。如果还没有钱包，可以用邮箱登录，由登录服务商 Privy 为你创建一个。你随时可以在<Link href="/portfolio" className="link">钱包页面</Link>导出它的私钥。每笔交易都会先在链上检查，然后在你的钱包中显示，由你确认。退出登录后，Bink 会忘记该钱包。</p>
    <Table head={["设置", "值"]} rows={[["网络", CHAIN.name], ["链 ID", String(CHAIN.id)], ["Gas 代币", CHAIN.gas], ["RPC", <code key="r">{CHAIN.rpc}</code>]]} /></> },
  { group: "使用 Bink", id: "agent", title: "助手", body: <>
    <p>助手能识别一组固定的请求，并根据市场数据回答。它绝不会自行发送交易。它不是语言模型，遇到超出范围的问题会直接告诉你。中文和英文都可以使用。</p>
    <Table head={["请求", "示例"]} rows={[["列表", "“看看最新的代币”"], ["查询", "“$BINK 怎么样？”"], ["交易", "“买 20 美元的 $BINK”、“卖出我的 $BINK”"], ["准备发行", "“发行 Binkpad，代码 BINK”"], ["收益", "“我能领取多少手续费？”"]]} />
    <p>代码可能重复。根据任何回答操作之前，请先核对合约地址。</p></> },
  { group: "使用 Bink", id: "tokens", title: "代币与流动性池", body: <>
    <p>发行时，10 亿枚代币全部进入一个 Uniswap v4 池，开盘市值约为 30 OKB。其他配对币种以固定数量开盘，在发射台设立时价值大致相同，约 2,700 美元。没有联合曲线，也没有“毕业”一说：代币从第一秒起就在 Uniswap 上交易，池子和地址永远不变。GeckoTerminal 通常会在几分钟内收录新池子。</p>
    <p>发行只需支付网络 Gas 费，以 {CHAIN.gas} 支付。Bink 只从交易中获得收入。每笔交易收取 1% 到 10% 的手续费，在发行时固定。创建者获得 80%，Bink 获得 20%。买入和卖出都以该代币的配对币种支付手续费，因此任何一方都不会收到代币本身。手续费会累积在发射台中，直到有人领取；在本站领取一次，即可同时支付双方。报价已包含手续费。</p>
    <p>发射台是每个池子的 Uniswap v4 hook。它只在每次兑换时收取手续费，不做其他任何事：既不能阻止交易，也不能更改费率。</p></> },
  { group: "参考", id: "security", title: "安全", body: <ul>
    <li>唯一的官方 $BINK 是 <Link href={`/token/${OFFICIAL_TOKEN}`} className="link break-all font-mono">{OFFICIAL_TOKEN}</Link>，由 <code className="break-all">{OFFICIAL_WALLET}</code> 发行。任何其他同名代币都与我们无关。官方消息只来自 <a href={X_URL} className="link" target="_blank" rel="noreferrer">@binkpad_fun</a>。</li>
    <li>发行时的流动性归发射台合约所有，该合约没有提取流动性的功能。</li>
    <li>已发行的代币没有所有者，不能增发，不能暂停，也没有转账税。</li>
    <li>Bink 绝不保管你的密钥。卖出时的授权仅限于你要卖出的数量。</li>
    <li>发射台合约尚未经过独立审计。请只投入你能承受损失的资金。</li>
    <li>任何人都可以用任何名称发行代币。在这里显示不代表我们认可。</li></ul> },
];
