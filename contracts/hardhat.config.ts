import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

// Monad testnet değerleri: https://docs.monad.xyz/developer-essentials/testnet
// Gizli değerler .env yerine Hardhat keystore ile ya da ortam değişkeniyle verilir:
//   npx hardhat keystore set MONAD_DEPLOYER_PRIVATE_KEY
export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  paths: {
    sources: "./src",
    tests: { solidity: "./test" },
  },
  solidity: {
    profiles: {
      default: { version: "0.8.28" },
      production: {
        version: "0.8.28",
        settings: { optimizer: { enabled: true, runs: 200 } },
      },
    },
  },
  networks: {
    monadTestnet: {
      type: "http",
      chainType: "l1",
      chainId: 10143,
      url: configVariable("MONAD_RPC_URL"),
      accounts: [configVariable("MONAD_DEPLOYER_PRIVATE_KEY")],
    },
  },
});
