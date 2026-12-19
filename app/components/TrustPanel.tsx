import { ArrowUpRight, BookUser, CalendarX2, ShieldCheck } from "lucide-react";
import { explorerAddress } from "@/lib/chain";
import { monDayAddress } from "@/lib/contract";

const ITEMS = [
  {
    icon: CalendarX2,
    title: "Davetler ödeme başlatamaz",
    text: "Sadece senin oluşturduğun etkinlikler okunur. Başkasının gönderdiği takvim daveti listeye bile girmez.",
  },
  {
    icon: BookUser,
    title: "AI adres seçemez",
    text: "Alıcı adresi adres defterinden gelir. Tutarı, alıcıyı ve zamanı görmeden cüzdan imzası istenmez.",
  },
  {
    icon: ShieldCheck,
    title: "Executor kuralları değiştiremez",
    text: "Alıcı ve tutar kontratta sabittir. Zamanından önce çalıştırılamaz; süre dolarsa fon sana geri döner.",
  },
];

export default function TrustPanel() {
  return (
    <section className="rounded-[28px] bg-surface p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-brand">Neden güvenli?</h2>
          <p className="text-sm text-muted">Yetki yalnızca senin cüzdan imzandan gelir. Gerisini kontrat zorlar.</p>
        </div>
        {monDayAddress && <ContractLink />}
      </div>
      <ul className="mt-6 grid gap-5 md:grid-cols-3 md:gap-8">
        {ITEMS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint/25 text-brand">
              <Icon size={19} />
            </span>
            <div>
              <p className="font-semibold text-brand">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ContractLink({ className = "" }: { className?: string }) {
  if (!monDayAddress) return null;
  return (
    <a
      href={explorerAddress(monDayAddress)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-brand transition-colors hover:border-line-strong hover:bg-raised ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      Kontrat
      <span className="font-mono text-muted">
        {monDayAddress.slice(0, 6)}…{monDayAddress.slice(-4)}
      </span>
      <ArrowUpRight size={13} />
    </a>
  );
}
