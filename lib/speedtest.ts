export type Phase = "ping" | "download" | "upload" | "done";

export type Result = {
  phase: Phase;
  latency: number | null; // ms
  jitter: number | null; // ms
  download: number | null; // Mbps
  upload: number | null; // Mbps
  samples: number[]; // Mbps over time for the current phase
};

export const IDLE: Result = {
  phase: "ping",
  latency: null,
  jitter: null,
  download: null,
  upload: null,
  samples: [],
};

const PINGS = 10;
const STREAMS = 4;
const DURATION_MS = 8000;
const WARMUP_MS = 1000; // ignore the ramp-up while connections open
const SAMPLE_MS = 200;
const DOWN_BYTES = 25 * 1024 * 1024;
const UP_BYTES = 4 * 1024 * 1024; // stays under common 4.5 MB body limits

export const SAMPLE_COUNT = DURATION_MS / SAMPLE_MS;

type Count = (bytes: number) => void;
type Worker = (count: Count, signal: AbortSignal) => Promise<void>;

export async function runSpeedTest(
  signal: AbortSignal,
  onUpdate: (result: Result) => void,
) {
  const result: Result = { ...IDLE };
  const update = (patch: Partial<Result>) => {
    Object.assign(result, patch);
    onUpdate({ ...result });
  };
  // Emits the live speed and appends it to the graph samples.
  const track = (key: "download" | "upload") => (mbps: number) =>
    update({ [key]: mbps, samples: [...result.samples, mbps] });

  update({});
  update(await ping(signal));

  update({ phase: "download" });
  update({ download: await measure(download, track("download"), signal) });

  update({ phase: "upload", samples: [] });
  const payload = new Blob(
    Array<Uint8Array<ArrayBuffer>>(UP_BYTES / 65536).fill(
      crypto.getRandomValues(new Uint8Array(65536)),
    ),
  );
  const uploadWorker: Worker = (count, s) => upload(payload, count, s);
  update({ upload: await measure(uploadWorker, track("upload"), signal) });

  update({ phase: "done" });
}

async function ping(signal: AbortSignal) {
  const times: number[] = [];
  for (let i = 0; i <= PINGS; i++) {
    const start = performance.now();
    await fetch("/api/down?bytes=0", { signal, cache: "no-store" });
    times.push(performance.now() - start);
  }
  times.shift(); // the first request pays for connection setup

  const sorted = [...times].sort((a, b) => a - b);
  const diffs = times.slice(1).map((t, i) => Math.abs(t - times[i]));
  return {
    latency: sorted[Math.floor(sorted.length / 2)],
    jitter: diffs.reduce((sum, d) => sum + d, 0) / diffs.length,
  };
}

// Runs parallel workers for a fixed time and returns the average Mbps.
async function measure(
  worker: Worker,
  onSample: (mbps: number) => void,
  outer: AbortSignal,
) {
  const signal = AbortSignal.any([outer, AbortSignal.timeout(DURATION_MS)]);
  const start = performance.now();
  let bytes = 0;
  let base = { time: start, bytes: 0 };
  let warm = false;

  const mbps = () => {
    const now = performance.now();
    if (!warm && now - start >= WARMUP_MS) {
      warm = true;
      base = { time: now, bytes };
      return null; // nothing measured yet in the new window
    }
    return ((bytes - base.bytes) * 8) / 1e6 / ((now - base.time) / 1000);
  };

  const timer = setInterval(() => {
    const value = mbps();
    if (value !== null) onSample(value);
  }, SAMPLE_MS);

  const count: Count = (n) => (bytes += n);
  const runs = await Promise.allSettled(
    Array.from({ length: STREAMS }, async () => {
      while (!signal.aborted) await worker(count, signal);
    }),
  );
  clearInterval(timer);

  outer.throwIfAborted();
  const failed = runs.find((run) => run.status === "rejected" && bytes === 0);
  if (failed) throw new Error("Speed test failed");
  return mbps() ?? 0;
}

const download: Worker = async (count, signal) => {
  const response = await fetch(`/api/down?bytes=${DOWN_BYTES}`, {
    signal,
    cache: "no-store",
  });
  if (!response.ok || !response.body) throw new Error("Download failed");
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    count(value.length);
  }
};

// XHR because fetch cannot report upload progress.
function upload(body: Blob, count: Count, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let sent = 0;
    xhr.upload.onprogress = (event) => {
      count(event.loaded - sent);
      sent = event.loaded;
    };
    xhr.onload = () => resolve();
    xhr.onabort = () => resolve();
    xhr.onerror = () => reject(new Error("Upload failed"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.open("POST", "/api/up");
    xhr.send(body);
  });
}
