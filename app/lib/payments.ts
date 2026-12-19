"use client";
import { useMemo } from "react";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { PaymentStatus, type Payment } from "@shared/types";
import { contractReady, monDayAbi, monDayAddress } from "./contract";
import { monadTestnet } from "./chain";

export { PaymentStatus, type Payment };

/** Takvim etkinliği henüz zincire gitmemişse "calendar" durumu. */
export type UiStatus = PaymentStatus | "calendar";

export const STATUS_META: Record<string, { label: string; color: string }> = {
  calendar: { label: "Takvim", color: "#e8e8ed" },
  [PaymentStatus.Scheduled]: { label: "Planlandı", color: "#0071e3" },
  [PaymentStatus.PendingApproval]: { label: "Onay bekliyor", color: "#5ac8fa" },
  [PaymentStatus.Executed]: { label: "Gerçekleşti", color: "#34c759" },
  [PaymentStatus.Cancelled]: { label: "İptal edildi", color: "#8e8e93" },
  [PaymentStatus.Expired]: { label: "Süresi doldu", color: "#ff9f0a" },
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
