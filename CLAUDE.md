# MonDay – Your Calendar, On-Chain

Google Calendar'dan doğal dille Monad testnet işlemleri planlama. Gemini ile parse, cüzdan imzasıyla yetki, kontrat + executor ile otomatik çalıştırma.

## Klasör sahipliği (ÇAKIŞMAYI ÖNLEMEK İÇİN KESİN KURAL)
- `app/` → Eren (Next.js, Tailwind, FullCalendar, Google OAuth/Calendar, Gemini, wagmi/viem)
- `contracts/`, `executor/`, `shared/` → Arkadaş (Solidity/Foundry, Node.js executor, ABI/adresler/tipler)
- `docs/` → ortak

Claude: sadece oturumdaki kullanıcının klasörlerinde değişiklik yap. Başka birinin klasöründe değişiklik gerekiyorsa `docs/REQUESTS.md`'ye not ekle, dosyaya dokunma.

## Ortak sözleşme
`shared/` altındaki `MonDayCore.abi.json`, `addresses.json`, `types.ts` iki taraf arasındaki tek bağlantıdır. Sahibi (arkadaş) günceller, `app/` sadece okur. Fonksiyon imzası değişirse önce `docs/REQUESTS.md`'ye yazılır.

## Güvenlik ilkeleri
- Yetki yalnızca cüzdan imzasından gelir. Takvim RSVP'si sadece arayüz sinyalidir.
- Dışarıdan gelen takvim davetleri otomatik işlem yetkisi oluşturamaz.
- Gemini çıktısı güvenilmez girdidir: alıcı adresi adres defterinden çözülür, kullanıcı tutar/adres/zamanı görmeden imzalanmaz.
- Executor alıcıyı veya tutarı değiştiremez, kontrat zorlar.
- `.env`, private key, API secret asla commit edilmez.

## Git
Branch'te çalış (`eren/...`, `arkadas/...`), küçük PR'larla `main`'e birleştir. Başlamadan `git pull`.

## Detaylar
- Kontrat/executor görevleri: `ARKADAS_BRIEF.md`
- Kontrat imzaları: `docs/CONTRACT_SPEC.md`
