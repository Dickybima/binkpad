// Compiles the contracts and writes ABI plus bytecode to contracts/BinkLaunchpad.json.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const solc = require("solc");

const read = (p) => readFileSync(p.startsWith("@") ? `node_modules/${p}` : p, "utf8");
const input = {
  language: "Solidity",
  sources: { "contracts/BinkLaunchpad.sol": { content: read("contracts/BinkLaunchpad.sol") } },
  settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 800 }, outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input), { import: (p) => { try { return { contents: read(p) }; } catch (e) { return { error: e.message }; } } }));
for (const e of out.errors ?? []) console.log(e.formattedMessage);
if ((out.errors ?? []).some((e) => e.severity === "error")) process.exit(1);
const c = out.contracts["contracts/BinkLaunchpad.sol"].BinkLaunchpad;
writeFileSync("contracts/BinkLaunchpad.json", JSON.stringify({ compiler: solc.version(), settings: input.settings, abi: c.abi, bytecode: `0x${c.evm.bytecode.object}` }, null, 1) + "\n");
console.log(`BinkLaunchpad: ${c.evm.deployedBytecode.object.length / 2} bytes`);
