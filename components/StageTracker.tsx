import { STAGES } from "@/lib/thrivar/stages";

// Where she is in the model, from what she has actually done. Not a score.
export default function StageTracker({ done, current }: { done: boolean[]; current: number }) {
  return (
    <ol className="grid grid-cols-5 gap-2" aria-label="Your transformation, stage by stage">
      {STAGES.map((s, i) => {
        const isDone = done[i];
        const isCurrent = i === current;
        return (
          <li key={s.key} aria-current={isCurrent ? "step" : undefined}>
            <span
              className={`block h-1 rounded-full ${
                isCurrent ? "bg-midnight" : isDone ? "bg-champagne" : "bg-midnight/15"
              }`}
              aria-hidden="true"
            />
            <span
              className={`mt-2 block text-xs leading-tight sm:text-sm ${
                isCurrent ? "font-medium text-midnight" : "text-mineral-deep"
              }`}
            >
              {s.label}
              <span className="sr-only">{isDone ? " (done)" : isCurrent ? " (you are here)" : ""}</span>
            </span>
            <span className="mt-1 hidden text-xs leading-snug text-mineral-deep lg:block">{s.line}</span>
          </li>
        );
      })}
    </ol>
  );
}
