"use client";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { formatEther } from "viem";
import { monadTestnet } from "@/lib/chain";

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
          className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
        >
          {isPending ? "Bağlanıyor…" : "MetaMask ile bağlan"}
        </button>
        {error && <span className="text-xs text-danger">{error.message.slice(0, 80)}</span>}
      </div>
    );
  }

  const wrong = chainId !== monadTestnet.id;
  return (
    <div className="flex items-center gap-3 text-sm">
      {wrong ? (
        <button
          onClick={() => switchChain({ chainId: monadTestnet.id })}
          className="rounded-xl bg-warn px-3 py-2 font-medium text-black"
        >
          Monad Testnet&apos;e geç
        </button>
      ) : (
        <span className="text-muted">{bal ? `${Number(formatEther(bal.value)).toFixed(3)} MON` : ""}</span>
      )}
      <button
        onClick={() => disconnect()}
        className="rounded-xl border border-line-strong px-3 py-2 font-mono text-accent-soft hover:bg-accent/10"
      >
        {address!.slice(0, 6)}…{address!.slice(-4)}
      </button>
    </div>
  );
}
