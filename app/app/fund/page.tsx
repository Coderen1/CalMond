"use client";
import { useState } from "react";
import { isAddress, parseEther } from "viem";
import { useAccount, useSendTransaction, useWaitForTransactionReceipt } from "wagmi";
import ConnectButton from "@/components/ConnectButton";
import { explorerTx, monadTestnet } from "@/lib/chain";

// Sadece geliştirme: ekip cüzdanlarına (deployer/executor) gas için test MON göndermek.
const PRESETS = [
  { label: "Ozan – deployer", to: "0xeD92589C64907E231c2678eca17d4A731EaDf690" },
  { label: "Ozan – executor", to: "0x93F691Fb189f95a945630Af55b6e220426039EBE" },
] as const;

export default function FundPage() {
  const { isConnected, chainId } = useAccount();
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Test MON gönder</h1>
        <ConnectButton />
      </div>
      <p className="text-sm text-zinc-400">Geliştirme sayfası. Her gönderimi MetaMask&apos;ta sen onaylarsın.</p>
      {isConnected && chainId === monadTestnet.id ? (
        PRESETS.map((p) => <SendRow key={p.to} label={p.label} to={p.to} />)
      ) : (
        <p className="text-sm text-amber-300">MetaMask&apos;ı bağla ve Monad Testnet&apos;e geç.</p>
      )}
    </main>
  );
}

function SendRow({ label, to }: { label: string; to: `0x${string}` }) {
  const [amount, setAmount] = useState("2");
  const { sendTransaction, data: hash, isPending, error } = useSendTransaction();
  const receipt = useWaitForTransactionReceipt({ hash, chainId: monadTestnet.id });
  const valid = isAddress(to) && Number(amount) > 0;
  return (
    <div className="space-y-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="text-sm font-medium">{label}</div>
      <div className="break-all font-mono text-xs text-zinc-400">{to}</div>
      <div className="flex items-center gap-2">
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-24 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm"
        />
        <span className="text-sm text-zinc-400">MON</span>
        <button
          disabled={!valid || isPending || receipt.isLoading}
          onClick={() => sendTransaction({ to, value: parseEther(amount), chainId: monadTestnet.id })}
          className="ml-auto rounded-xl bg-violet-600 px-4 py-1.5 text-sm font-medium hover:bg-violet-500 disabled:opacity-50"
        >
          {isPending ? "Cüzdanda…" : receipt.isLoading ? "Onaylanıyor…" : "Gönder"}
        </button>
      </div>
      {receipt.data?.status === "success" && <p className="text-xs text-emerald-400">Gönderildi.</p>}
      {hash && (
        <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="text-xs text-violet-300 underline">
          Explorer
        </a>
      )}
      {error && <p className="text-xs text-red-400">{(error as { shortMessage?: string }).shortMessage ?? error.message}</p>}
    </div>
  );
}
