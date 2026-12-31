import { parseAbi } from "viem";

export const FEES = [1, 2, 3, 5, 10] as const;
export const SUPPLY = 1_000_000_000;

export const launchpadAbi = parseAbi([
  "struct LaunchView { address token; address creator; address feeRecipient; uint256 createdAt; uint24 fee; uint160 sqrtPriceX96; address quote; string name; string symbol; }",
  "function launch(string name, string symbol, bytes metadata, address feeRecipient, uint24 fee, address quote, uint256 firstBuy, bytes32 salt) payable returns (address token)",
  "function collect(address token) returns (uint256 amount)",
  "function setFeeRecipient(address token, address recipient)",
  "function setTreasury(address treasury)",
  "function withdrawTreasury(address currency)",
  "function count() view returns (uint256)",
  "function latest(uint256 skip, uint256 limit) view returns (LaunchView[])",
  "function get(address token) view returns (LaunchView)",
  "function metadataOf(address token) view returns (bytes)",
  "function claimable(address token) view returns (uint256)",
  "function treasury() view returns (address)",
  "function treasuryBalance(address currency) view returns (uint256)",
  "function startTick(address currency) view returns (int24)",
  "function setQuote(address currency, int24 tick)",
  "function poolIdOf(address token) view returns (bytes32)",
  "event Launched(address indexed token, address indexed creator, address feeRecipient, address quote, uint24 fee, bytes32 poolId)",
  "error NotPoolManager()", "error NotAllowed()", "error BadName()", "error BadSymbol()", "error BadFee()", "error BadQuote()", "error BadValue()", "error BadMetadata()", "error ZeroAddress()", "error UnknownToken()", "error TransferFailed()", "error PartialFill()", "error Reentered()",
]);
