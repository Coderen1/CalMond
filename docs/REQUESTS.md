# Cross-folder İstekler

Başkasının klasöründe değişiklik gerekirse buraya yaz. Format:

- [ ] (kimden → kime) Ne gerekiyor, neden.

- [ ] (arkadaş → Eren) `app/lib/chain.ts` explorer URL'i güncel değil. Monad dokümanında (docs.monad.xyz/developer-essentials/testnet) testnet explorer'ları `https://testnet.monadvision.com` ve `https://testnet.monadscan.com`. Ayrıca testnet 2025-12-16'da genesis'ten sıfırlanmış; viem >= 2.40 ile `import { monadTestnet } from "viem/chains"` hazır geliyor.
- [ ] (arkadaş → Eren) Bilgi: P0 imzaları kesinleşti, `docs/CONTRACT_SPEC.md`'de. Spec'e ek olarak `PaymentExpired` eventi ve `getOwnerPaymentIds(owner)` / `isExecutable(id)` / `nextPaymentId()` view'ları var (dashboard için `getOwnerPaymentIds` işine yarar).
