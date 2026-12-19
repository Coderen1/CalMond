import { createConfig, fallback, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { monadTestnet } from "./chain";

// metaMask() bağlayıcısı @metamask/connect-evm paketini istiyor; tarayıcı eklentisi için injected yeterli.
export const wagmiConfig = createConfig({
  chains: [monadTestnet],
  connectors: [injected({ target: "metaMask" })],
  transports: { [monadTestnet.id]: fallback(monadTestnet.rpcUrls.default.http.map((u) => http(u, { batch: true }))) },
  ssr: true,
});
