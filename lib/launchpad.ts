import { parseAbi } from "viem";

export const FEES = [1, 2, 3, 5, 10] as const;
export const START_TICK = 173_200;
/** The milestone Bink calls graduation: a fully diluted value of about 800 OKB. */
export const GRADUATION_TICK = 140_400;
export const SUPPLY = 1_000_000_000;

export const launchpadAbi = parseAbi([
  "struct LaunchView { address token; address creator; address feeRecipient; uint256 createdAt; uint24 fee; uint160 sqrtPriceX96; string name; string symbol; }",
  "function launch(string name, string symbol, bytes metadata, address feeRecipient, uint24 fee, bytes32 salt) payable returns (address token)",
  "function collect(address token) returns (uint256 nativeAmount, uint256 tokenAmount)",
  "function setFeeRecipient(address token, address recipient)",
  "function setTreasury(address treasury)",
  "function withdrawTreasury(address currency)",
  "function count() view returns (uint256)",
  "function latest(uint256 skip, uint256 limit) view returns (LaunchView[])",
  "function get(address token) view returns (LaunchView)",
  "function metadataOf(address token) view returns (bytes)",
  "function claimable(address token) view returns (uint256 nativeAmount, uint256 tokenAmount)",
  "function treasury() view returns (address)",
  "function treasuryBalance(address currency) view returns (uint256)",
  "function launchLiquidity() view returns (uint128)",
  "function poolIdOf(address token) view returns (bytes32)",
  "event Launched(address indexed token, address indexed creator, address feeRecipient, uint24 fee, bytes32 poolId)",
  "error NotPoolManager()", "error NotAllowed()", "error BadName()", "error BadSymbol()", "error BadFee()", "error BadMetadata()", "error ZeroAddress()", "error UnknownToken()", "error TransferFailed()", "error Reentered()",
]);

const priceAt = (tick: number) => 1.0001 ** -tick;

/** 0 at the opening price, 100 at the graduation line. */
export function progress(priceNative: number): number {
  const start = priceAt(START_TICK);
  return Math.min(100, Math.max(0, ((priceNative - start) / (priceAt(GRADUATION_TICK) - start)) * 100));
}
