"use client";
import { signIn, signOut, useSession } from "next-auth/react";

export default function GoogleButton() {
  const { data, status } = useSession();
  if (status === "loading") return null;
  if (!data)
    return (
      <button
        onClick={() => signIn("google")}
        className="rounded-xl border border-line-strong px-4 py-2 text-sm hover:bg-raised"
      >
        Google ile giriş
      </button>
    );
  return (
    <button
      onClick={() => signOut()}
      className="rounded-xl border border-line-strong px-3 py-2 text-sm text-ink/80 hover:bg-raised"
      title="Çıkış yap"
    >
      {data.user?.email}
    </button>
  );
}
