"use client";
import { signIn, signOut, useSession } from "next-auth/react";
import { CalendarDays, LogOut } from "lucide-react";

export default function GoogleButton() {
  const { data, status } = useSession();
  if (status === "loading") return null;
  if (!data)
    return (
      <button
        onClick={() => signIn("google")}
        className="flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-medium text-brand shadow-card hover:bg-raised"
      >
        <CalendarDays size={15} />
        Google ile giriş
      </button>
    );
  return (
    <button
      onClick={() => signOut()}
      className="group hidden items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm text-muted shadow-card hover:bg-raised md:flex"
      title="Çıkış yap"
    >
      {data.user?.email}
      <LogOut size={14} className="opacity-50 group-hover:opacity-100" />
    </button>
  );
}
