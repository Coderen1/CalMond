# MonDay – Kontrat & Executor Görev Dosyası

Selam! Bu dosya senin tarafını anlatıyor. Kendi Claude'una da ver, önce bunu okusun.

**Proje:** MonDay – Google Calendar'dan doğal dille blockchain işlemi planlama (Monad testnet).
**Bizim hedefimiz:** Hackathon demosu (90 sn): takvimde etkinlik → Gemini parse → cüzdanla onay → fonlar kontratta kilitli → zamanı gelince executor transferi yapar → Monad Explorer'da kanıt.

---

## 1. Kim neye sahip (çakışmayı önlemek için)

| Klasör | Sahibi |
|---|---|
| `contracts/` | **Sen** |
| `executor/` | **Sen** |
| `shared/` | **Sen yazarsın**, ben sadece okurum |
| `app/` (Next.js, Calendar, Gemini, UI, cüzdan) | **Ben (Eren)** |

Kurallar:
- Sadece kendi klasörüne yaz. Başkasının klasöründe değişiklik gerekiyorsa `docs/REQUESTS.md`'ye not düş.
- Herkes kendi branch'inde çalışır (`arkadas/contracts`), küçük PR'larla `main`'e birleştirilir. `main`'e direkt push yok.
- Her başlamadan önce `git pull`, bitirince küçük commit + push.
- `.env` ve private key'ler **asla** commit edilmez. Gizli bilgileri bana mesajla at.
- Her klasörün kendi `package.json`'u var, kökte ortak bağımlılık yok.

---

## 2. Senin işin

### A) `contracts/` – `MonDayCore.sol` (Solidity, Foundry önerim)

**P0 (önce bu, demo için şart):**
- `schedulePayment(address recipient, uint256 executeAfter, uint256 expiresAt) payable returns (uint256 id)`
  - Gönderilen MON kontratta kilitlenir.
- `executePayment(uint256 id)`
  - Herkes çağırabilir (executor çağıracak) ama kontrat şunları zorlar:
    - `block.timestamp >= executeAfter` ve `< expiresAt`
    - durum `Scheduled` olmalı (ikinci kez çalışamaz)
    - para **sadece kayıtlı alıcıya ve kayıtlı tutarda** gider
- `cancelPayment(uint256 id)` → sadece sahibi, iptalde fon geri döner
- `withdrawAvailableFunds(uint256 id)` → süresi dolmuş/iptal edilmiş ödemenin fonu sahibine döner
- `getPaymentDetails(uint256 id)` view
- Eventler: `PaymentScheduled`, `PaymentExecuted`, `PaymentCancelled` (executor ve frontend bunları dinleyecek)

Status enum:
```solidity
enum PaymentStatus { Scheduled, PendingApproval, Executed, Cancelled, Expired }
```

Güvenlik kuralları: yetkisiz transfer yok, zamanından önce çalışma yok, çift çalışma yok, alıcı sonradan değişemez, reentrancy koruması (checks-effects-interactions veya `ReentrancyGuard`). Her ödeme ayrı bir kayıt (mapping), global state'ten kaçın.

**P1 (P0 çalışınca):**
- Multisig: `createMultisigPayment`, `approvePayment`, `revokeApproval` (2/3, 3/5, %100 eşik)
- Recurring: `createRecurringPayment`, `executeRecurringPayment` (toplam limit, tekrar sayısı, bitiş tarihi)
- Gas-aware: executor için `maxFee` / geri ödeme sınırı

Foundry testleri yaz (zaman öncesi çağrı revert, çift çalışma revert, yetkisiz iptal revert, expiry sonrası withdraw vb.).

### B) `executor/` – Node.js servisi
- `PaymentScheduled` eventlerini dinle (viem), bir kuyrukta tut (restart'ta zincirden geri yükle).
- Zamanı gelince `executePayment(id)` çağır, başarısızsa retry et.
- Executor'ın kendi cüzdanı (gas için testnet MON) olacak. Kullanıcı fonlarına dokunamaz, sadece fonksiyonu tetikler.
- Çalıştırınca log bas (demo'da gösteririz).

### C) `shared/` – bizim ortak sözleşmemiz (en önemli kısım)
Her deploy sonrası güncelle:
- `shared/MonDayCore.abi.json`
- `shared/addresses.json` → `{ "chainId": ..., "MonDayCore": "0x..." }`
- `shared/types.ts` → `Payment`, `PaymentStatus` tipleri

Ben bunları sadece okuyup frontend'de kullanıyorum. Fonksiyon imzasını değiştirirsen **önce bana haber ver**.

---

## 3. Sıra önerisi
1. `git clone`, branch aç, Foundry kur (`foundryup`).
2. Kontratın **imzalarını** ilk saat içinde `shared/` ve `docs/CONTRACT_SPEC.md`'ye yaz, ben mock ile devam edeyim.
3. P0 kontrat + testler → Monad testnet'e deploy → `addresses.json` güncelle.
4. Executor.
5. Sonra multisig, recurring, gas-aware.

## 4. Monad testnet notları
- EVM uyumlu, standart Foundry/viem çalışır. RPC URL ve chain ID için güncel Monad dokümanına bak (kendi Claude'una da kontrol ettir, ezberden gitmesin).
- Monad'da ücret gas **limit** üzerinden alınıyor. Executor çağrılarında gas limitini simülasyonla belirleyip makul tut.
- Faucet'ten hem deployer hem executor cüzdanına testnet MON al.

Sorun olursa yaz. İyi çalışmalar!
