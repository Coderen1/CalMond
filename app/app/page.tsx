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
        <Dashboard />
      </main>
    </>
  );
}
