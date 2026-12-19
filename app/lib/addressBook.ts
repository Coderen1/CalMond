import { isAddress, getAddress } from "viem";
import book from "@/data/address-book.json";

const entries = book as Record<string, string>;

/** İsim ya da 0x adresini doğrulanmış adrese çözer. Bulunamazsa null. */
export function resolveRecipient(name: string): `0x${string}` | null {
  const trimmed = name.trim();
  if (isAddress(trimmed)) return getAddress(trimmed);
  const hit = entries[trimmed.toLowerCase()];
  return hit && isAddress(hit) ? getAddress(hit) : null;
}
