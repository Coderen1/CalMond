"use client";
import { signIn, signOut, useSession } from "next-auth/react";

export default function GoogleButton() {
  const { data, status } = useSession();
  if (status === "loading") return null;
  if (!data)
    return (
      <button
        onClick={() => signIn("google")}
        className="rounded-xl border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800"
      >
        Google ile giriş
      </button>
    );
  return (
    <button
      onClick={() => signOut()}
      className="rounded-xl border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
      title="Çıkış yap"
    >
      {data.user?.email}
    </button>
  );
}
