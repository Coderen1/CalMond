/** Cüzdan / zincir hatalarını kullanıcı diline çevirir. Ham mesaj sadece title'da kalır. */
export function walletErrorText(e: unknown): string {
  const raw = `${(e as { shortMessage?: string })?.shortMessage ?? ""} ${(e as Error)?.message ?? String(e ?? "")}`.toLowerCase();
  if (/user rejected|user denied|rejected the request|denied transaction/.test(raw)) return "İşlemi cüzdanda iptal ettin.";
  if (/insufficient funds|exceeds the balance|insufficient balance/.test(raw)) return "Bakiyen bu işlem için yetersiz.";
  if (/chain mismatch|wrong network|chain id|switch chain|unrecognized chain/.test(raw)) return "Cüzdan Monad Testnet'te değil.";
  if (/rate limit|429|too many requests/.test(raw)) return "Ağ şu an yoğun. Birkaç saniye sonra tekrar dene.";
  if (/connector not found|provider not found|no injected|cannot find module|metamask/.test(raw)) return "MetaMask bulunamadı. Eklentinin açık olduğundan emin ol.";
  if (/already pending|request already/.test(raw)) return "Cüzdanda bekleyen bir istek var, önce onu tamamla.";
  if (/notscheduled/.test(raw)) return "Bu ödeme artık beklemede değil.";
  if (/notexpiredyet/.test(raw)) return "Süre henüz dolmadı, fon daha sonra geri çekilebilir.";
  if (/notowner/.test(raw)) return "Bu ödeme bu cüzdana ait değil.";
  if (/invalidtimewindow/.test(raw)) return "Ödeme zamanı geçersiz. Etkinlik saatini kontrol et.";
  if (/failed to fetch|network|timeout|timed out/.test(raw)) return "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
  return "İşlem tamamlanamadı. Tekrar dene.";
}

/** /api/parse yanıtını (durum kodu) kullanıcı diline çevirir. */
export function parseErrorText(status: number): string {
  if (status === 401) return "Google oturumunun süresi doldu. Çıkış yapıp tekrar giriş yap.";
  if (status === 422) return "Bu etkinlikte ödeme talimatı bulamadık. Başlığa “Ozan'a 0.01 MON gönder” gibi yaz.";
  if (status === 502) return "Yapay zeka servisine şu an ulaşılamıyor. Birkaç saniye sonra tekrar dene.";
  return "Etkinlik analiz edilemedi. Tekrar dene.";
}

/** /api/calendar yanıtını kullanıcı diline çevirir. */
export function calendarErrorText(status: number): string {
  if (status === 401) return "Google oturumunun süresi doldu. Çıkış yapıp tekrar giriş yap.";
  return "Takvim şu an okunamadı. Biraz sonra tekrar dene.";
}
