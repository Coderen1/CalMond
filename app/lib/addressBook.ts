import { isAddress, getAddress } from "viem";
import book from "@/data/address-book.json";

const entries = book as Record<string, string>;

// Türkçe yönelme ekleri: Ozan'a, Ozana, Ahmet'e, Ayşe'ye, Ayşeye...
const SUFFIXES = ["'ya", "'ye", "'a", "'e", "ya", "ye", "a", "e"];

function lookup(key: string): `0x${string}` | null {
  const hit = entries[key];
  return hit && isAddress(hit) ? getAddress(hit) : null;
}

/** İsim ya da 0x adresini doğrulanmış adrese çözer. Sadece adres defterindeki isimler. Bulunamazsa null. */
export function resolveRecipient(name: string): `0x${string}` | null {
  const trimmed = name.trim().replace(/[’`]/g, "'");
  if (isAddress(trimmed)) return getAddress(trimmed);
  const key = trimmed.toLocaleLowerCase("tr-TR");
  const exact = lookup(key);
  if (exact) return exact;
  for (const s of SUFFIXES) {
    if (key.endsWith(s) && key.length > s.length + 1) {
      const hit = lookup(key.slice(0, -s.length));
      if (hit) return hit;
    }
  }
  return null;
}

/** Adresten adres defterindeki ismi bulur (gösterim için). */
export function nameFor(address: string): string | null {
  const a = address.toLowerCase();
  const hit = Object.entries(entries).find(([, v]) => v.toLowerCase() === a);
  return hit ? hit[0][0].toLocaleUpperCase("tr-TR") + hit[0].slice(1) : null;
}
