# MonDayCore – Kontrat Spesifikasyonu (P0 kesin)

Sahibi: arkadaş. Değişiklik olursa önce `docs/REQUESTS.md`'ye yaz.
Kaynak: `contracts/src/MonDayCore.sol` · ABI: `shared/MonDayCore.abi.json` · Adres: `shared/addresses.json` · Tipler: `shared/types.ts`

Ağ: Monad Testnet, chainId `10143`, RPC `https://testnet-rpc.monad.xyz`, explorer `https://testnet.monadvision.com` (alternatif `https://testnet.monadscan.com`). Kaynak: docs.monad.xyz/developer-essentials/testnet

## Enum
```solidity
enum PaymentStatus { Scheduled, PendingApproval, Executed, Cancelled, Expired }
```

## Struct
```solidity
struct Payment {
    uint256 id;
    address owner;
    address recipient;
    uint256 amount;        // wei
    uint256 executeAfter;  // unix sn, bu andan itibaren çalışır
    uint256 expiresAt;     // unix sn, bu andan itibaren çalışmaz
    PaymentStatus status;
}
```

## P0 fonksiyonlar
```solidity
function schedulePayment(address recipient, uint256 executeAfter, uint256 expiresAt) external payable returns (uint256 id);
function executePayment(uint256 id) external;          // herkes çağırabilir (executor)
function cancelPayment(uint256 id) external;           // sadece owner, fon hemen iade
function withdrawAvailableFunds(uint256 id) external;  // expiresAt geçtiyse fon owner'a (herkes tetikleyebilir)
function getPaymentDetails(uint256 id) external view returns (Payment memory);

// Ek view'lar (UI/executor kolaylığı)
function nextPaymentId() external view returns (uint256);                 // id'ler 1'den başlar
function getOwnerPaymentIds(address owner) external view returns (uint256[] memory); // dashboard
function isExecutable(uint256 id) external view returns (bool);
```

Kurallar:
- `schedulePayment`: `recipient != 0`, `msg.value > 0`, `executeAfter < expiresAt`, `expiresAt > now`. Gönderilen MON kontratta kilitlenir.
- `executePayment`: `status == Scheduled`, `executeAfter <= now < expiresAt`. Para sadece kayıtlı alıcıya, kayıtlı tutarda gider.
- `cancelPayment`: sadece owner, sadece `Scheduled` iken.
- `withdrawAvailableFunds`: sadece `Scheduled` ve `now >= expiresAt`. Status → `Expired`.
- `getPaymentDetails`: süresi dolmuş ama fonu çekilmemiş ödeme `Expired` olarak döner (zincirde hâlâ `Scheduled`).
- `PendingApproval` P1 multisig için ayrıldı.

## Eventler
```solidity
event PaymentScheduled(uint256 indexed id, address indexed owner, address indexed recipient, uint256 amount, uint256 executeAfter, uint256 expiresAt);
event PaymentExecuted(uint256 indexed id);
event PaymentCancelled(uint256 indexed id);
event PaymentExpired(uint256 indexed id);   // withdrawAvailableFunds sonrası
```

## Hatalar (custom errors)
`InvalidRecipient`, `InvalidAmount`, `InvalidTimeWindow`, `PaymentNotFound`, `NotOwner`, `NotScheduled`, `TooEarly`, `PaymentHasExpired`, `NotExpiredYet`, `TransferFailed`, `Reentrancy`.
Frontend'de viem `ContractFunctionRevertedError.data.errorName` ile okunabilir.

## Gas notu (Monad)
Monad'da ücret **gas limit** üzerinden alınır (`gas_limit * price`). Revert eden simülasyonda MetaMask çok yüksek limit koyabilir; çağrıyı önce `simulateContract` ile doğrulayın.

## P1 (sonra)
createMultisigPayment, approvePayment, revokeApproval, createRecurringPayment, executeRecurringPayment
