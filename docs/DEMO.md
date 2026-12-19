# MonDay – Demo (90 sn)

## Demodan 15 dk önce
- [ ] `shared/addresses.json` dolu, Eren `git pull` yaptı, `app/`'te buton "Cüzdanla onayla…" diyor (deploy bekleniyor değil).
- [ ] Executor çalışıyor: `cd executor && npm start` → log'da kontrat adresi görünüyor. Executor cüzdanında gas için MON var.
- [ ] `cd app && npm run dev` → http://localhost:3000. Google ile giriş yapılmış, MetaMask Monad Testnet'te bağlı.
- [ ] MetaMask RPC'si `https://rpc.ankr.com/monad_testnet` (resmi RPC hız limitine takılıyor).
- [ ] Alıcı adres defterinde: `app/data/address-book.json` (şu an sadece `ozan`).
- [ ] Prova ödemesi: 0.01 MON ile bir tur uçtan uca deneyin, toast ve yeşil renk göründü mü bakın.
- [ ] Google Takvim'de demo etkinliğini **hazırla ama saatini demo anında ayarla** (bkz. adım 1).

## Akış
| Süre | Ekranda | Söylenecek |
|---|---|---|
| 0–10 sn | Dashboard: takvim, kilitli fon kartları | "Ödemeleri toplantı gibi planlıyoruz. Takvim arayüz, yetki cüzdanda." |
| 10–25 sn | Google Takvim'de etkinlik: **"Ozan'a 0.01 MON gönder"**, saati **şimdi + 2 dk** | "Doğal dille yazıyorum, başka bir şey yok." |
| 25–40 sn | MonDay → **Takvimi tara** → **AI ile analiz et** | "Gemini tutarı, alıcıyı, zamanı çıkarıyor. Alıcı adresi AI'dan değil adres defterinden geliyor." |
| 40–55 sn | Onay kartı: tutar, adres, zaman, son geçerlilik, gas → **Cüzdanla onayla** → MetaMask | "Kullanıcı her şeyi görmeden imza yok. Fonlar kontratta kilitleniyor." |
| 55–70 sn | Takvimde etkinlik mor, "Zincirdeki ödemeler"de geri sayım; Explorer linki | "Executor alıcıyı ya da tutarı değiştiremez, kontrat zorluyor. İstersem iptal ederim." |
| 70–90 sn | Süre dolunca: yeşil toast "Ödeme gerçekleşti", takvim yeşile döner | "Zamanı gelince Monad'da otomatik çalıştı. Kaçarsa 24 saat sonra fon sahibine geri çekilebilir." |

Executor 3 sn'de, arayüz 5 sn'de bir yoklar: zaman geldikten sonra ~10 sn içinde yeşile döner. Sahnede bekleme uzarsa sıradaki slayta/soruya geçin, toast gelince dönün.

## Güvenlik soruları için kısa cevaplar
- **Biri bana takvim daveti gönderirse?** Sadece kendi oluşturduğun etkinlikler listelenir; davetler işlem yetkisi oluşturamaz.
- **AI yanlış anlarsa?** Çıktı zod ile doğrulanır, alıcı adres defterinden çözülür, kullanıcı imzadan önce her alanı görür.
- **Executor kötü niyetliyse?** Sadece `executePayment(id)` çağırabilir; alıcı ve tutar kontratta sabit, erken çalıştıramaz.
- **Executor çökerse?** Süre dolunca `withdrawAvailableFunds` ile fon sahibine döner (arayüzde "Fonu geri çek").

## Plan B
- Gemini yavaş/hatalı: etkinlik başlığını sade tut ("Ozan'a 0.01 MON gönder"), tekrar analiz et.
- RPC hız limiti: MetaMask'ta Ankr RPC; uygulama zaten Ankr → resmi RPC sırasıyla dener.
- Executor gecikirse: kontratta `executePayment` herkese açık; Explorer'dan elle çağırmak da gösterilebilir.
- İnternet/Google girişi giderse: önceden alınmış ekran kaydı.
