"use client";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { formatEther } from "viem";
import { monadTestnet } from "@/lib/chain";
import { walletErrorText } from "@/lib/errors";
import { Loader2, TriangleAlert, Wallet } from "lucide-react";

export default function ConnectButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const { data: bal } = useBalance({ address });

  if (!isConnected) {
    const mm = connectors.find((c) => c.id === "io.metamask" || c.name === "MetaMask") ?? connectors[0];
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          onClick={() => connect({ connector: mm, chainId: monadTestnet.id })}
          disabled={isPending}
          className="flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-soft disabled:opacity-60"
        >
          {isPending ? <Loader2 size={15} className="animate-spin" /> : <Wallet size={15} />}
          {isPending ? "Bağlanıyor…" : "MetaMask ile bağlan"}
        </button>
        {error && (
          <span className="max-w-64 text-right text-xs text-danger" title={error.message}>
            {walletErrorText(error)}
          </span>
        )}
      </div>
    );
  }

  const wrong = chainId !== monadTestnet.id;
  return (
    <div className="flex items-center gap-3 text-sm">
      {wrong ? (
        <button
          onClick={() => switchChain({ chainId: monadTestnet.id })}
          className="flex items-center gap-1.5 rounded-full bg-warn px-4 py-2 font-medium text-white"
        >
          <TriangleAlert size={15} />
          Monad Testnet&apos;e geç
        </button>
      ) : (
        <span className="hidden font-medium tabular-nums text-brand sm:inline">{bal ? `${Number(formatEther(bal.value)).toFixed(3)} MON` : ""}</span>
      )}
      <button
        onClick={() => disconnect()}
        className="flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 font-mono text-xs text-brand shadow-card hover:bg-raised"
      >
        <span className="h-2 w-2 rounded-full bg-mint ring-2 ring-mint/30" />
        {address!.slice(0, 6)}…{address!.slice(-4)}
      </button>
    </div>
  );
}
