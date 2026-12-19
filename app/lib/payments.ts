"use client";
import { useMemo } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { PaymentStatus, type Payment } from "@shared/types";
import { contractReady, monDayAbi, monDayAddress } from "./contract";
import { monadTestnet } from "./chain";

export { PaymentStatus, type Payment };

/** Takvim etkinliği henüz zincire gitmemişse "calendar" durumu. */
export type UiStatus = PaymentStatus | "calendar";

export const STATUS_META: Record<string, { label: string; color: string; pill: string }> = {
  calendar: { label: "Takvim", color: "#3f3a52", pill: "bg-zinc-700/40 text-zinc-300" },
  [PaymentStatus.Scheduled]: { label: "Planlandı", color: "#8b5cf6", pill: "bg-violet-500/15 text-violet-300" },
  [PaymentStatus.PendingApproval]: { label: "Onay bekliyor", color: "#0ea5e9", pill: "bg-sky-500/15 text-sky-300" },
  [PaymentStatus.Executed]: { label: "Gerçekleşti", color: "#10b981", pill: "bg-emerald-500/15 text-emerald-300" },
  [PaymentStatus.Cancelled]: { label: "İptal edildi", color: "#52525b", pill: "bg-zinc-600/30 text-zinc-400" },
  [PaymentStatus.Expired]: { label: "Süresi doldu", color: "#f59e0b", pill: "bg-amber-500/15 text-amber-300" },
};

// RPC kotası paylaşılıyor (resmi RPC + Ankr): sadece zamanı yaklaşan ödeme varken sık oku.
const SLOW_MS = 60_000;
const FAST_MS = 5_000;
const NEAR_MS = 90_000;

function pollInterval(results: readonly { status: string; result?: unknown }[] | undefined): number {
  const now = Date.now();
  const near = (results ?? []).some((r) => {
    const p = r.result as Payment | undefined;
    return r.status === "success" && p?.status === PaymentStatus.Scheduled && Number(p.executeAfter) * 1000 - now < NEAR_MS;
  });
  return near ? FAST_MS : SLOW_MS;
}

/** Bağlı cüzdanın tüm ödemeleri, 5 sn'de bir tazelenir. Kontrat yoksa boş. */
export function usePayments() {
  const { address } = useAccount();
  const enabled = contractReady && !!address;

  const ids = useReadContract({
    address: monDayAddress ?? undefined,
    abi: monDayAbi,
    functionName: "getOwnerPaymentIds",
    args: address ? [address] : undefined,
    chainId: monadTestnet.id,
    query: { enabled, refetchInterval: SLOW_MS },
  });
  const idList = (ids.data as bigint[] | undefined) ?? [];

  const details = useReadContracts({
    contracts: idList.map((id) => ({
      address: monDayAddress!,
      abi: monDayAbi,
      functionName: "getPaymentDetails",
      args: [id],
      chainId: monadTestnet.id,
    })),
    query: {
      enabled: enabled && idList.length > 0,
      refetchInterval: (q) => pollInterval(q.state.data as Parameters<typeof pollInterval>[0]),
    },
  });

  // details.data referansı veri değişmedikçe sabit (react-query structural sharing).
  const payments = useMemo(
    () =>
      (details.data ?? [])
        .flatMap((r) => (r.status === "success" ? [r.result as unknown as Payment] : []))
        .sort((a, b) => Number(a.executeAfter - b.executeAfter)),
    [details.data],
  );

  return {
    payments,
    isLoading: ids.isLoading || details.isLoading,
    refetch: () => {
      ids.refetch();
      details.refetch();
    },
  };
}
