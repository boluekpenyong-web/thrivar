// Plain, rule-based observations drawn only from what the person has actually done.
// Nothing here scores her or says who she is; each line states a count or a change in her own answers.

export type Notice = { text: string };

type Assessment = { when: string; scores: Record<string, number> };
type Focus = { dimension: string | null; status: string };

export function buildNotices(input: {
  assessments: Assessment[]; // oldest first
  focuses: Focus[];
  stepsCompleted: number;
  weeksWithSteps: number;
  weeklyAssessmentsDone: number;
  journalLast30: number;
  journalPrev30: number;
  labelOf: Record<string, string>;
}): Notice[] {
  const out: Notice[] = [];
  const { labelOf } = input;

  if (input.stepsCompleted > 0) {
    out.push({
      text: `You have completed ${input.stepsCompleted} step${input.stepsCompleted === 1 ? "" : "s"} across ${input.weeksWithSteps} week${input.weeksWithSteps === 1 ? "" : "s"}.`,
    });
  }
  if (input.weeklyAssessmentsDone > 0) {
    out.push({
      text: `You have finished ${input.weeklyAssessmentsDone} Weekly Assessment${input.weeklyAssessmentsDone === 1 ? "" : "s"}.`,
    });
  }

  if (input.journalLast30 > 0 || input.journalPrev30 > 0) {
    if (input.journalLast30 > input.journalPrev30) {
      out.push({
        text: `You wrote ${input.journalLast30} journal entr${input.journalLast30 === 1 ? "y" : "ies"} in the last 30 days, up from ${input.journalPrev30} in the 30 days before.`,
      });
    } else if (input.journalLast30 < input.journalPrev30) {
      out.push({
        text: `You wrote ${input.journalLast30} journal entr${input.journalLast30 === 1 ? "y" : "ies"} in the last 30 days, compared with ${input.journalPrev30} in the 30 days before.`,
      });
    } else {
      out.push({ text: `You wrote ${input.journalLast30} journal entries in each of the last two months.` });
    }
  }

  // Which dimension she has chosen to work on most often
  const count: Record<string, number> = {};
  for (const f of input.focuses) if (f.dimension) count[f.dimension] = (count[f.dimension] ?? 0) + 1;
  const ranked = Object.entries(count).sort((a, b) => b[1] - a[1]);
  if (ranked.length > 0 && ranked[0][1] > 1) {
    out.push({ text: `You have chosen to work on ${labelOf[ranked[0][0]] ?? ranked[0][0]} ${ranked[0][1]} times.` });
  }

  // Change between her first and latest assessment, stated as a change in her answers
  if (input.assessments.length >= 2) {
    const first = input.assessments[0].scores;
    const last = input.assessments[input.assessments.length - 1].scores;
    const diffs = Object.keys(labelOf)
      .filter((k) => typeof first[k] === "number" && typeof last[k] === "number")
      .map((k) => ({ k, d: Math.round(last[k] - first[k]) }))
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const top = diffs[0];
    if (top && Math.abs(top.d) >= 5) {
      out.push({
        text: `Since your first assessment, your answers about ${labelOf[top.k]} have moved ${top.d > 0 ? "up" : "down"} the most.`,
      });
    } else if (diffs.length > 0) {
      out.push({ text: "Your answers have stayed close to where they were in your first assessment." });
    }
  }
  return out;
}
