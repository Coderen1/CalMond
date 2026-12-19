import { Suspense } from "react";
import ConnectButton from "@/components/ConnectButton";
import GoogleButton from "@/components/GoogleButton";
import Dashboard from "@/components/Dashboard";
import Logo from "@/components/Logo";
import { ContractLink } from "@/components/TrustPanel";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <h1 className="flex items-center gap-3">
            <Logo />
            <span className="hidden text-sm text-muted lg:inline">Takviminden zincire ödeme</span>
          </h1>
          <ContractLink className="ml-auto mr-1 hidden xl:inline-flex" />
          <div className="flex items-center gap-2 sm:gap-3">
            <GoogleButton />
            <ConnectButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {/* Dashboard şimdiki zamanı okur (geri sayım, yoklama aralığı): build'de önceden render edilmez. */}
        <Suspense fallback={<DashboardSkeleton />}>
          <Dashboard />
        </Suspense>
      </main>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-8" aria-hidden>
      <div className="h-48 rounded-[28px] bg-brand/90" />
      <div className="grid gap-8 lg:grid-cols-[420px_minmax(0,1fr)]">
        <div className="h-80 rounded-3xl bg-surface shadow-card" />
        <div className="h-[560px] rounded-[28px] bg-surface shadow-card" />
      </div>
    </div>
  );
}
