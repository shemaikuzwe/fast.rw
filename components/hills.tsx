import { SAMPLE_COUNT } from "@/lib/speedtest";

const W = 700;
const H = 190;
const STEPS = 56;

// Decorative back ridge; the front ridge is the real speed graph.
function ridge(base: number, amp: number, phase: number) {
  let d = `M0,${H}`;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const y =
      H * base +
      Math.sin(t * 7 + phase) * H * amp +
      Math.sin(t * 17 + phase) * H * amp * 0.3;
    d += `L${(t * W).toFixed(1)},${y.toFixed(1)}`;
  }
  return `${d}L${W},${H}Z`;
}

const BACK = ridge(0.42, 0.09, 1);
const MIDDLE = ridge(0.58, 0.07, 3.4);

export function Hills({ samples, live }: { samples: number[]; live: boolean }) {
  const peak = Math.max(...samples, 1) * 1.1;
  const slots = Math.max(SAMPLE_COUNT, samples.length) - 1;
  const points = samples.map((mbps, i) => [
    (i / slots) * W,
    H - 4 - (mbps / peak) * H * 0.55,
  ]);
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L");
  const end = points.at(-1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
      <path d={BACK} className="fill-hill-1" />
      <path d={MIDDLE} className="fill-hill-2" opacity={0.7} />
      {end && (
        <>
          <path d={`M${line}L${end[0]},${H}L0,${H}Z`} className="fill-background" opacity={0.85} />
          <path d={`M${line}`} className="fill-none stroke-accent" strokeWidth={2} strokeLinejoin="round" />
          {live && <circle cx={end[0]} cy={end[1]} r={5} className="fill-accent" />}
        </>
      )}
    </svg>
  );
}
