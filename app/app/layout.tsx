import type { Metadata } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

// latin-ext: ğ, ş, ı, İ için.
const publicSans = Public_Sans({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-public-sans" });

export const metadata: Metadata = {
  title: "MonDay – Your Calendar, On-Chain",
  description: "Schedule transactions like meetings.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`dark ${publicSans.variable}`}>
      <body className="min-h-screen bg-bg font-sans text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
