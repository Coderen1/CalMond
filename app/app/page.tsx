import ConnectButton from "@/components/ConnectButton";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          Mon<span className="text-violet-400">Day</span>
        </h1>
        <ConnectButton />
      </header>
      <p className="mt-10 text-zinc-400">Takvim ve dashboard buraya gelecek.</p>
    </main>
  );
}
