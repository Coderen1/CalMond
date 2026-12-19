# MonDayCore – Kontrat Spesifikasyonu (taslak)

Sahibi: arkadaş. Değişiklik olursa önce `docs/REQUESTS.md`'ye yaz.

## Enum
```solidity
enum PaymentStatus { Scheduled, PendingApproval, Executed, Cancelled, Expired }
```

## P0
```solidity
function schedulePayment(address recipient, uint256 executeAfter, uint256 expiresAt) external payable returns (uint256 id);
function executePayment(uint256 id) external;
function cancelPayment(uint256 id) external;
function withdrawAvailableFunds(uint256 id) external;
function getPaymentDetails(uint256 id) external view returns (/* Payment struct */);
```

## Eventler
```solidity
event PaymentScheduled(uint256 indexed id, address indexed owner, address indexed recipient, uint256 amount, uint256 executeAfter, uint256 expiresAt);
event PaymentExecuted(uint256 indexed id);
event PaymentCancelled(uint256 indexed id);
```

## P1 (sonra)
createMultisigPayment, approvePayment, revokeApproval, createRecurringPayment, executeRecurringPayment
