// Derlenen ABI'yi ve (varsa) Monad testnet deploy adresini shared/ altına yazar.
// Kullanım: npm run build && npm run export-abi
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shared = join(root, "..", "shared");
const CHAIN_ID = 10143;

const artifactPath = join(root, "artifacts", "src", "MonDayCore.sol", "MonDayCore.json");
const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
writeFileSync(join(shared, "MonDayCore.abi.json"), JSON.stringify(artifact.abi, null, 2) + "\n");
console.log(`ABI -> shared/MonDayCore.abi.json (${artifact.abi.length} öğe)`);

const deployed = join(root, "ignition", "deployments", `chain-${CHAIN_ID}`, "deployed_addresses.json");
if (existsSync(deployed)) {
  const addrs = JSON.parse(readFileSync(deployed, "utf8"));
  const address = addrs["MonDayCoreModule#MonDayCore"];
  const out = { chainId: CHAIN_ID, MonDayCore: address };
  writeFileSync(join(shared, "addresses.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`Adres -> shared/addresses.json (${address})`);
} else {
  console.log("Henüz testnet deploy yok, addresses.json değişmedi.");
}
