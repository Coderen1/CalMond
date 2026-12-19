import { createConfig, http } from "wagmi";
import { injected, metaMask } from "wagmi/connectors";
import { monadTestnet } from "./chain";

export const wagmiConfig = createConfig({
  chains: [monadTestnet],
  connectors: [metaMask(), injected()],
  transports: { [monadTestnet.id]: http() },
  ssr: true,
});
