import type { NextRequest } from "next/server";

const MAX_BYTES = 50 * 1024 * 1024;
// Random bytes so proxies and browsers cannot compress the payload.
const CHUNK = crypto.getRandomValues(new Uint8Array(64 * 1024));

// Streams `bytes` of data. `bytes=0` doubles as the latency probe.
export function GET(request: NextRequest) {
  const asked = Number(request.nextUrl.searchParams.get("bytes")) || 0;
  let left = Math.min(Math.max(asked, 0), MAX_BYTES);

  const headers = {
    "Content-Type": "application/octet-stream",
    "Content-Length": String(left),
    "Cache-Control": "no-store",
  };

  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (left <= 0) return controller.close();
      const part = left >= CHUNK.length ? CHUNK : CHUNK.subarray(0, left);
      left -= part.length;
      controller.enqueue(part);
    },
  });

  return new Response(stream, { headers });
}
