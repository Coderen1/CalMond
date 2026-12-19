import ConnectButton from "@/components/ConnectButton";
import GoogleButton from "@/components/GoogleButton";
import Dashboard from "@/components/Dashboard";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-3">
          <h1 className="text-xl font-semibold tracking-tight">
            MonDay
            <span className="ml-3 hidden text-sm font-normal text-muted sm:inline">Takviminden zincire ödeme</span>
          </h1>
          <div className="flex items-center gap-3">
            <GoogleButton />
            <ConnectButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 pb-16 pt-8">
        <Dashboard />
      </main>
    </>
  );
}
