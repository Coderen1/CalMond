"use client";
import { useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "next-auth/react";
import { MotionConfig } from "framer-motion";
import { wagmiConfig } from "@/lib/wagmi";

export default function Providers({ children }: { children: React.ReactNode }) {
  // Pencere odağında yeniden okuma kapalı: RPC kotası paylaşılıyor.
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  return (
    <SessionProvider refetchInterval={5 * 60}>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={qc}>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </QueryClientProvider>
      </WagmiProvider>
    </SessionProvider>
  );
}
