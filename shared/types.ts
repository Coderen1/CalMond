// MonDayCore ile app/ ve executor/ arasındaki ortak tipler.
// Kaynak: contracts/src/MonDayCore.sol — imza değişirse önce docs/REQUESTS.md.

export enum PaymentStatus {
  Scheduled = 0,
  PendingApproval = 1, // P1 (multisig) için ayrıldı, P0'da kullanılmıyor
  Executed = 2,
  Cancelled = 3,
  Expired = 4,
}

/** getPaymentDetails(id) dönüşü. Süresi dolmuş ama çekilmemiş ödeme Expired döner. */
export interface Payment {
  id: bigint;
  owner: `0x${string}`;
  recipient: `0x${string}`;
  amount: bigint; // wei
  executeAfter: bigint; // unix saniye
  expiresAt: bigint; // unix saniye
  status: PaymentStatus;
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  [PaymentStatus.Scheduled]: "Scheduled",
  [PaymentStatus.PendingApproval]: "Pending approval",
  [PaymentStatus.Executed]: "Executed",
  [PaymentStatus.Cancelled]: "Cancelled",
  [PaymentStatus.Expired]: "Expired",
};
