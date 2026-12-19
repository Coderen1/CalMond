import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import GoogleProvider from "next-auth/providers/google";

/** Google erişim anahtarı ~1 saat geçerli; süresi dolmadan refresh token ile yeniler. */
async function refreshAccessToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken) return { ...token, error: "RefreshFailed" };
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
      }),
      cache: "no-store",
    });
    const j = (await r.json()) as { access_token?: string; expires_in?: number; refresh_token?: string };
    if (!r.ok || !j.access_token) throw new Error(`refresh ${r.status}`);
    return {
      ...token,
      accessToken: j.access_token,
      expiresAt: Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600),
      refreshToken: j.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch {
    return { ...token, error: "RefreshFailed" };
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "openid email profile https://www.googleapis.com/auth/calendar.readonly",
          prompt: "consent",
          access_type: "offline",
        },
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at,
          error: undefined,
        };
      }
      // 10 dk pay: istemci oturumu 5 dk'da bir yokladığı için API'ler süresi dolmuş anahtar görmez.
      if (token.expiresAt && Date.now() < (token.expiresAt - 600) * 1000) return token;
      return refreshAccessToken(token);
    },
    // Access/refresh token client'a gönderilmez; sadece yenileme hatası bilgisi gider.
    async session({ session, token }) {
      return { ...session, error: token.error };
    },
  },
};
