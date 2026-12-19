export enum PaymentStatus {
  Scheduled = 0,
  PendingApproval = 1,
  Executed = 2,
  Cancelled = 3,
  Expired = 4,
}

export interface Payment {
  id: bigint;
  owner: `0x${string}`;
  recipient: `0x${string}`;
  amount: bigint;
  executeAfter: bigint;
  expiresAt: bigint;
  status: PaymentStatus;
}
