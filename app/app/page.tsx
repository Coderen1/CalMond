import ConnectButton from "@/components/ConnectButton";
import GoogleButton from "@/components/GoogleButton";
import CalendarPanel from "@/components/CalendarPanel";

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">
          Mon<span className="text-violet-400">Day</span>
        </h1>
        <div className="flex items-center gap-3">
          <GoogleButton />
          <ConnectButton />
        </div>
      </header>
      <div className="mt-10">
        <CalendarPanel />
      </div>
    </main>
  );
}
