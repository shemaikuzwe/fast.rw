"use client";

import { useEffect, useState } from "react";
import { Hills } from "@/components/hills";
import { IDLE, runSpeedTest, type Phase, type Result } from "@/lib/speedtest";
import { verdicts } from "@/lib/verdict";

const HEADLINE: Record<Phase, string> = {
  ping: "Checking latency…",
  download: "Testing download…",
  upload: "Testing upload…",
  done: "Your download speed",
};

function format(value: number | null, digits = 1) {
  if (value === null) return "—";
  return value.toFixed(value >= 100 ? 0 : digits);
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="border-r border-line px-4 py-4 last:border-0 sm:px-5">
      <span className="label">{label}</span>
      <b className="mt-2 block text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
        {value}
        <em className="ml-1 font-mono text-[11px] font-normal text-dim not-italic">{unit}</em>
      </b>
    </div>
  );
}

export function SpeedTest() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>(IDLE);
  const [failed, setFailed] = useState(false);

  // The test starts on load and again whenever `attempt` changes.
  useEffect(() => {
    const controller = new AbortController();
    runSpeedTest(controller.signal, setResult).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const { phase, download, upload, latency, jitter } = result;
  const done = phase === "done";
  const busy = !done && !failed;
  const speed = phase === "upload" ? upload : download;
  const items = verdicts(download ?? 0, upload ?? 0, latency ?? 0);

  function restart() {
    setFailed(false);
    setAttempt(attempt + 1);
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      <header className="px-6 py-5 text-xl font-extrabold tracking-tight">
        fast<span className="text-accent">.rw</span>
      </header>

      <section className="px-6 pt-6 text-center">
        <p className="label" role="status">
          {failed ? "Could not reach the test server" : HEADLINE[phase]}
        </p>
        <div className="relative z-10 mt-2 inline-flex items-start gap-2.5">
          <span className="text-[clamp(96px,26vw,184px)] leading-[0.86] font-extrabold tracking-[-0.06em] tabular-nums">
            {speed === null ? "0" : format(speed)}
          </span>
          <span className="pt-3 text-xl font-semibold">Mbps</span>
        </div>
        <div className="-mt-4 sm:-mt-8">
          <Hills samples={result.samples} live={busy} />
        </div>
      </section>

      <div className="band" />

      <section className="grid grid-cols-3 bg-panel">
        <Stat label="Upload" value={format(upload)} unit="Mbps" />
        <Stat label="Latency" value={format(latency, 0)} unit="ms" />
        <Stat label="Jitter" value={format(jitter, 0)} unit="ms" />
      </section>

      <section className="grid gap-4 border-t border-line bg-panel px-6 py-5 sm:grid-cols-3 sm:gap-5">
        {items.map((item) => (
          <div key={item.title} className="text-sm font-semibold">
            {item.title}
            <div className="my-2 h-1 overflow-hidden rounded-full bg-line">
              <div
                className="h-full bg-accent transition-[width] duration-700"
                style={{ width: done ? `${item.score * 100}%` : 0 }}
              />
            </div>
            <p className="label">{done ? item.note : "—"}</p>
          </div>
        ))}
      </section>

      <footer className="flex justify-end px-6 py-4">
        <button
          onClick={restart}
          disabled={busy}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-background transition-colors hover:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60"
        >
          {busy ? "Testing…" : failed ? "Try again" : "Test again ↻"}
        </button>
      </footer>
    </main>
  );
}
