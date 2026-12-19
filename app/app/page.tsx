import ConnectButton from "@/components/ConnectButton";
import GoogleButton from "@/components/GoogleButton";
import Dashboard from "@/components/Dashboard";

export default function Home() {
  return (
    <main className="mx-auto max-w-7xl p-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">
          Mon<span className="text-violet-400">Day</span>
          <span className="ml-3 hidden text-sm font-normal text-zinc-500 sm:inline">Your calendar, on-chain</span>
        </h1>
        <div className="flex items-center gap-3">
          <GoogleButton />
          <ConnectButton />
        </div>
      </header>
      <div className="mt-8">
        <Dashboard />
      </div>
    </main>
  );
}
