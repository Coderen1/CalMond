"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/** Büyük, rakamları kayarak değişen geri sayım. */
export default function RollingCountdown({ to, className = "" }: { to: string; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, new Date(to).getTime() - now);
  if (diff === 0) return <span className={className}>Şimdi çalışıyor…</span>;

  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const pad = (n: number) => String(n).padStart(2, "0");
  const parts = [
    ...(d > 0 ? [{ v: String(d), unit: "g" }] : []),
    { v: pad(Math.floor((s % 86400) / 3600)), unit: "s" },
    { v: pad(Math.floor((s % 3600) / 60)), unit: "dk" },
    { v: pad(s % 60), unit: "sn" },
  ];
  return (
    <span className={`inline-flex items-baseline gap-3 font-mono tabular-nums ${className}`} aria-label="Kalan süre">
      {parts.map((p) => (
        <span key={p.unit} className="inline-flex items-baseline">
          {p.v.split("").map((ch, i) => (
            <span key={i} className="relative inline-block overflow-hidden" style={{ width: "0.62em", height: "1.1em" }}>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={ch}
                  className="absolute inset-0 text-center"
                  initial={{ y: "-100%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  exit={{ y: "100%", opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                >
                  {ch}
                </motion.span>
              </AnimatePresence>
            </span>
          ))}
          <span className="ml-1 font-sans text-[0.32em] font-medium opacity-70">{p.unit}</span>
        </span>
      ))}
    </span>
  );
}
