"use client";
import { useSyncExternalStore } from "react";
import { monDayAddress } from "./contract";

/** Takvim etkinliği → zincirdeki ödeme eşlemesi. Sadece arayüz içindir, yetki kaynağı değildir. */
export type Link = { paymentId: string; txHash: string };
type Links = Record<string, Link>;

const KEY = `monday:links:${monDayAddress ?? "none"}`;
const EMPTY: Links = {};
const subs = new Set<() => void>();
let cache: Links | null = null;

function read(): Links {
  if (cache === null) {
    try {
      cache = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Links;
    } catch {
      cache = {};
    }
  }
  return cache;
}

export function useLinks(): Links {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    read,
    () => EMPTY,
  );
}

export function saveLink(eventId: string, link: Link) {
  cache = { ...read(), [eventId]: link };
  localStorage.setItem(KEY, JSON.stringify(cache));
  subs.forEach((f) => f());
}
