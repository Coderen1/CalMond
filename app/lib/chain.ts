import { defineChain } from "viem";
import { monadTestnet as base } from "viem/chains";

// viem'in hazır tanımı; explorer'ı güncel olanla değiştiriyoruz (docs.monad.xyz/developer-essentials/testnet).
export const monadTestnet = defineChain({
  ...base,
  blockExplorers: { default: { name: "MonadVision", url: "https://testnet.monadvision.com" } },
});

export const explorerTx = (hash: string) => `${monadTestnet.blockExplorers.default.url}/tx/${hash}`;
export const explorerAddress = (addr: string) => `${monadTestnet.blockExplorers.default.url}/address/${addr}`;
