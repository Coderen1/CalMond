import type { Abi } from "viem";
import abiJson from "@shared/MonDayCore.abi.json";
import addresses from "@shared/addresses.json";

/** shared/ arkadaşın sahipliğinde; burada sadece okunur. */
export const monDayAbi = abiJson as Abi;
export const monDayAddress = (addresses.MonDayCore ?? null) as `0x${string}` | null;
/** ABI ve adres gelene kadar "Cüzdanla onayla" kapalı kalır. */
export const contractReady =
  !!monDayAddress && monDayAbi.some((x) => x.type === "function" && x.name === "schedulePayment");
