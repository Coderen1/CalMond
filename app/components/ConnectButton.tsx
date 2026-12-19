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
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
        >
          {isPending ? "Bağlanıyor…" : "MetaMask ile bağlan"}
        </button>
        {error && <span className="text-xs text-red-400">{error.message.slice(0, 80)}</span>}
      </div>
    );
  }

  const wrong = chainId !== monadTestnet.id;
  return (
    <div className="flex items-center gap-3 text-sm">
      {wrong ? (
        <button
          onClick={() => switchChain({ chainId: monadTestnet.id })}
          className="rounded-xl bg-amber-500 px-3 py-2 font-medium text-black"
        >
          Monad Testnet&apos;e geç
        </button>
      ) : (
        <span className="text-zinc-400">{bal ? `${Number(formatEther(bal.value)).toFixed(3)} MON` : ""}</span>
      )}
      <button
        onClick={() => disconnect()}
        className="rounded-xl border border-violet-500/40 px-3 py-2 font-mono text-violet-200 hover:bg-violet-500/10"
      >
        {address!.slice(0, 6)}…{address!.slice(-4)}
      </button>
    </div>
  );
}
