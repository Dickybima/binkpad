import { getLang, titled } from "@/lib/serverLang";
import { Page, PageHead } from "@/components/ui";
export const generateMetadata = titled("Privacy Policy");
export default async function Privacy() {
  if ((await getLang()) === "zh") return <PrivacyZh />;
  return <Page><PageHead eyebrow="Legal" title="Privacy Policy" /><div className="docs max-w-3xl">
    <section><h2>What Bink stores</h2><p>Bink has no user database and sets no tracking cookies. Your browser remembers which wallet you used last, and forgets it when you sign out. It also remembers the language you pick. Sign in is run by <a href="https://www.privy.io" className="link" target="_blank" rel="noreferrer">Privy</a>. If you use your email, Privy keeps that email and the wallet it made for you, under its own policy.</p></section>
    <section><h2>What leaves your browser</h2><ul><li>Privy loads on every page, so it receives your IP address and basic browser details. Connecting a phone wallet by code also uses WalletConnect.</li><li>Your wallet address goes to the X Layer network to read balances and send the transactions you approve, and to our server when you view creator fees.</li><li>Chat messages go to our server to be answered. They are not saved.</li><li>Whatever you put in a launch, including the logo and links, is written to a public blockchain and can never be removed.</li></ul></section>
    <section><h2>Hosting</h2><p>Our hosting provider may keep standard request logs for security and reliability.</p></section>
  </div></Page>;
}

function PrivacyZh() {
  return <Page><PageHead eyebrow="Legal" title="Privacy Policy">如中文版与英文版有出入，以英文版为准。</PageHead><div className="docs max-w-3xl">
    <section><h2>Bink 存储什么</h2><p>Bink 没有用户数据库，也不使用跟踪 Cookie。你的浏览器会记住上次使用的钱包，退出登录后即清除；它也会记住你选择的语言。登录服务由 <a href="https://www.privy.io" className="link" target="_blank" rel="noreferrer">Privy</a> 提供。如果你使用邮箱登录，Privy 会按其自身政策保存该邮箱以及为你创建的钱包。</p></section>
    <section><h2>哪些数据会离开你的浏览器</h2><ul><li>每个页面都会加载 Privy，因此它会收到你的 IP 地址和基本浏览器信息。通过扫码连接手机钱包时，还会使用 WalletConnect。</li><li>你的钱包地址会发送到 X Layer 网络，用于读取余额和发送你确认的交易；当你查看创作者收益时，也会发送到我们的服务器。</li><li>聊天消息会发送到我们的服务器以生成回答，不会被保存。</li><li>你在发行代币时填写的一切内容，包括图标和链接，都会写入公开区块链，永远无法删除。</li></ul></section>
    <section><h2>托管</h2><p>出于安全和稳定性考虑，我们的托管服务商可能会保留标准请求日志。</p></section>
  </div></Page>;
}
