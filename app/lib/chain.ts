import { defineChain } from "viem";
import { monadTestnet as base } from "viem/chains";

// viem'in hazır tanımı; explorer'ı güncel olanla değiştiriyoruz (docs.monad.xyz/developer-essentials/testnet).
export const monadTestnet = defineChain({
  ...base,
  // Resmi RPC hız limitine takılıyor; Ankr önce, resmi RPC yedek.
  rpcUrls: { default: { http: ["https://rpc.ankr.com/monad_testnet", ...base.rpcUrls.default.http] } },
  blockExplorers: { default: { name: "MonadVision", url: "https://testnet.monadvision.com" } },
});

export const explorerTx = (hash: string) => `${monadTestnet.blockExplorers.default.url}/tx/${hash}`;
export const explorerAddress = (addr: string) => `${monadTestnet.blockExplorers.default.url}/address/${addr}`;
