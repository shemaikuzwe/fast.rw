export type Verdict = { title: string; score: number; note: string };

// Turns raw numbers into "what is this connection good for".
export function verdicts(
  download: number,
  upload: number,
  latency: number,
): Verdict[] {
  return [
    {
      title: "4K streaming",
      score: Math.min(download / 25, 1),
      note: download >= 25 ? "Smooth" : download >= 10 ? "HD only" : "Will buffer",
    },
    {
      title: "Video calls",
      score: Math.min(upload / 3, 1),
      note:
        upload >= 3 && latency < 150
          ? "Clear HD"
          : upload >= 1
            ? "Standard quality"
            : "Choppy",
    },
    {
      title: "Online gaming",
      score: Math.min(Math.max(1 - (latency - 20) / 130, 0.05), 1),
      note: latency <= 40 ? "Low lag" : latency <= 100 ? "Playable" : "Laggy",
    },
  ];
}
