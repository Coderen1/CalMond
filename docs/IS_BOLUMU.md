# MonDay – İş Bölümü (3 saatlik plan)

İki kişiyiz. **Eren = `app/`**, **Arkadaş = `contracts/` + `executor/` + `shared/`**.
Kural: sadece kendi klasörüne yaz. Başka klasörde değişiklik lazımsa `docs/REQUESTS.md`'ye yaz.
Detaylı kontrat görevleri: `ARKADAS_BRIEF.md`. Kontrat imzaları: `docs/CONTRACT_SPEC.md`.

## Başlamadan (herkes, 10 dk)
- [ ] `git pull origin main` (arkadaş: `git checkout -b arkadas/contracts`)
- [ ] Monad testnet faucet'ten MON al (deployer + executor cüzdanı için ayrı ayrı)
- [ ] Gizli anahtarları (`.env`) birbirinize **mesajla** atın, repoya koymayın

## Eren (`app/`)
**Durum:** Next.js + Tailwind + wagmi/MetaMask bağlantısı hazır (`eren/app` branch'i).

| Sıra | İş | Not |
|---|---|---|
| 0 | Google Cloud OAuth client + Gemini API key → `app/.env.local` | Kendin yap, paralel |
| 1 | Google OAuth (next-auth) + Calendar etkinliklerini okuma | "Takvimi tara" butonu yeterli, arka plan polling yok |
| 2 | Gemini parse endpoint (`/api/parse`) | zod ile şema doğrula, alıcı adını adres defterinden (JSON) çöz |
| 3 | Onay ekranı: alıcı, tutar, zaman, gas | Kullanıcı görmeden imza yok |
| 4 | `schedulePayment` çağrısı (wagmi), fon kilitleme | Kontrat gelene kadar mock ABI |
| 5 | Dashboard + FullCalendar durum renkleri, canlı geri sayım | Mor tema, framer-motion |
| 6 | İptal (`cancelPayment`), Explorer linki, Completed durumu | Eventlerden/`getPaymentDetails`'ten oku |
| 7 | Demo provası | 90 sn akış |

## Arkadaş (`contracts/`, `executor/`, `shared/`)

| Sıra | İş | Not |
|---|---|---|
| 0 | Foundry kur, `contracts/` aç, faucet | |
| 1 | **İlk 30 dk:** fonksiyon imzalarını kesinleştir, `shared/` (ABI, types) ve `docs/CONTRACT_SPEC.md`'yi güncelle | Eren bunu bekliyor, en kritik adım |
| 2 | `MonDayCore.sol` P0: schedule / execute / cancel / withdraw / getPaymentDetails + eventler | |
| 3 | Foundry testleri (erken çalışma, çift çalışma, yetkisiz iptal, expiry) | |
| 4 | Monad testnet deploy → `shared/addresses.json` + gerçek ABI | Eren'e haber ver |
| 5 | `executor/`: eventleri dinle, zamanı gelince `executePayment` çağır, retry, log | Laptopta çalışsın, Vercel gerekmez |
| 6 | Uçtan uca test: Eren'in UI'ından ödeme → executor → Explorer | |
| 7 | P1 (zaman kalırsa): multisig, recurring | |

## Zaman çizelgesi

| Süre | Eren | Arkadaş |
|---|---|---|
| 0:00–0:30 | OAuth/Gemini key, Calendar okuma başla | **İmzalar + shared/ push** |
| 0:30–1:15 | Gemini parse, onay ekranı (mock ABI) | Kontrat P0 + testler |
| 1:15–1:45 | Dashboard/takvim UI | Deploy, `addresses.json` + ABI push |
| 1:45–2:15 | Gerçek kontrata bağla, geri sayım, iptal | Executor |
| 2:15–2:45 | Entegrasyon, bug fix | Entegrasyon, bug fix |
| 2:45–3:00 | Demo provası | Demo provası |

## Senkron noktaları (buralarda birbirinizi bekleyin)
1. **İmzalar hazır** (0:30) → Eren mock yerine gerçek ABI tiplerini kullanır.
2. **Deploy bitti** (~1:45) → Eren `shared/addresses.json`'u çekip gerçek kontratla çalışır.
3. **Executor çalışıyor** (~2:15) → ilk uçtan uca test.

## Zaman yetmezse
- Multisig: kontratta çalışsın, UI'da önceden hazırlanmış örnek göster.
- Recurring ve gas dashboard: sunumda "gelecek vizyonu" olarak anlat.
- Takvime geri yazma (Completed): UI'daki durum yeterli.

## Git akışı
- Her kişi kendi branch'inde çalışır, küçük commit atar, işi bitince `main`'e PR açar.
- Başlamadan `git pull`. `.env` asla commit edilmez.
- `shared/` değiştiğinde Eren'e mesaj at.
