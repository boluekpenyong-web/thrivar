// The THRIVAR transformation model, as the person sees it:
// Understand -> Make sense -> Choose -> Act -> Integrate.
// Where she is in it is worked out only from what she has actually done
// (a map, reflections, a chosen focus, completed steps, a finished weekly assessment).
// Nothing here is scored or guessed.

export const STAGES = [
  { key: "understand", label: "Understand", line: "See where you are" },
  { key: "sense", label: "Make sense", line: "Reflect on what it shows" },
  { key: "choose", label: "Choose", line: "Pick what to change" },
  { key: "act", label: "Act", line: "Practise it this week" },
  { key: "integrate", label: "Integrate", line: "Review what changed" },
] as const;

export type StageFacts = {
  hasMap: boolean;
  reflections: number; // journal entries + coach conversations
  hasFocus: boolean;
  completedSteps: number; // steps marked complete in the latest week
  assessmentDone: boolean; // latest week's Weekly Assessment is finished
};

export function stageStatus(f: StageFacts) {
  const done = [
    f.hasMap,
    f.hasMap && (f.reflections > 0 || f.hasFocus),
    f.hasFocus,
    f.hasFocus && f.completedSteps > 0,
    f.hasFocus && f.assessmentDone,
  ];
  const first = done.findIndex((d) => !d);
  // 5 means every stage is done for now (the next week starts the loop again)
  return { done, current: first === -1 ? 5 : first };
}

// A Weekly Assessment counts as finished if it was completed, or is a first-version reflection.
export function assessmentIsDone(answers: unknown): boolean {
  if (!answers || typeof answers !== "object") return false;
  const a = answers as Record<string, unknown>;
  if (typeof a.completedAt === "string" && a.completedAt) return true;
  return ["completed", "learned", "difficult", "carryForward"].some(
    (k) => typeof a[k] === "string" && (a[k] as string).trim() !== ""
  );
}
