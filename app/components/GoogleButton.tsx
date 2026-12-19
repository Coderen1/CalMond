"use client";
import { signIn, signOut, useSession } from "next-auth/react";

export default function GoogleButton() {
  const { data, status } = useSession();
  if (status === "loading") return null;
  if (!data)
    return (
      <button
        onClick={() => signIn("google")}
        className="rounded-full bg-surface px-4 py-2 text-sm font-medium shadow-card hover:bg-raised"
      >
        Google ile giriş
      </button>
    );
  return (
    <button
      onClick={() => signOut()}
      className="rounded-full bg-surface px-4 py-2 text-sm text-muted shadow-card hover:bg-raised"
      title="Çıkış yap"
    >
      {data.user?.email}
    </button>
  );
}
