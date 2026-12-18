// THRIVAR core model: six dimensions, Current State, Current Edge.
// This is intentionally rule-based and deterministic for v1 - no AI here.
// Current Tension and Current Focus are NOT computed in this file; they
// come from the AI narrative layer (generate-map route), which reads this
// output but adds its own interpretation on top.

export type PillarKey =
  | "identity"
  | "perspective"
  | "belonging"
  | "purpose"
  | "capacity"
  | "agency";

export interface Pillar {
  key: PillarKey;
  label: string;
  question: string;
  // What this dimension reads, in one plain line, spoken to the person ("you").
  definition: string;
  // The belief most often sitting under a low score here. The coach tests it; it never assigns it.
  belief: string;
  q: string[];
  // true = agreeing means the opposite of strength, so the score is flipped (11 - answer).
  // Mixing both kinds stops "agree with everything" from looking like thriving.
  reverse: boolean[];
}

export const PILLARS: Pillar[] = [
  {
    key: "identity",
    label: "Identity",
    question: "Do you know who you are?",
    definition:
      "Knowing who you are has three layers. Awareness: you are coming to know yourself. Discovery: you know your strengths, your weaknesses and what triggers you, and you use that as leverage. Execution: you practise who you are, because identity is a muscle.",
    belief: "This is just who I am.",
    q: [
      "Without my roles and achievements, I could still say clearly who I am.",
      "I know my strengths, my weaknesses and what triggers me, and I use that deliberately.",
      "In the past month, I regularly acted in ways that prove who I say I am, not just believe it.",
    ],
    reverse: [false, false, false],
  },
  {
    key: "perspective",
    label: "Perspective",
    question: "Do you challenge what you believe?",
    definition: "How you explain your life to yourself, and how openly you test those explanations.",
    belief: "That's just how things are.",
    q: [
      "When something goes wrong, I can name the story I am telling myself about it and question whether it is true.",
      "There is a belief about myself or my life that I keep returning to, even though it has not helped me.",
    ],
    reverse: [false, true],
  },
  {
    key: "belonging",
    label: "Belonging",
    question: "Who really knows you, and who do you perform for?",
    definition: "Where you are known and honest, and where you perform.",
    belief: "I have to earn my place.",
    q: [
      "There is at least one person who knows the real me, including the parts I am not proud of.",
      "I often present a version of myself that I think will be accepted.",
    ],
    reverse: [false, true],
  },
  {
    key: "purpose",
    label: "Purpose",
    question: "Do you know what you are called to do?",
    definition: "What matters most to you, and where you are deliberately heading.",
    belief: "My purpose is something I find, not something I choose.",
    q: [
      "I can say in a sentence what my life is for right now and what I am steering toward.",
      "In the past year I said no to something good because it did not fit what matters most to me.",
    ],
    reverse: [false, false],
  },
  {
    key: "capacity",
    label: "Capacity",
    question: "What can you actually carry right now, and what are you using as an excuse?",
    definition: "The energy, support and resources you have for this season, emotionally and practically.",
    belief: "I will start when I have more.",
    q: [
      "I have the energy, support and resources this season of life asks of me.",
      "I often say I am too busy or too tired for the things that matter most to me.",
    ],
    reverse: [false, true],
  },
  {
    key: "agency",
    label: "Agency",
    question: "What have you decided, and what have you done about it?",
    definition: "Whether you move your own life by your own decisions.",
    belief: "Things happen to me.",
    q: [
      "Last week I decided something important and acted on it without anyone asking me to.",
      "I often wait for the right moment, or for someone's permission, before I move.",
    ],
    reverse: [false, true],
  },
];

// Assessments taken before update 15 measured "direction" instead of "perspective".
// Old records keep working; this only lets them be named.
export const LEGACY_LABELS: Record<string, string> = { direction: "Direction" };

export function labelFor(key: string): string {
  return PILLARS.find((p) => p.key === key)?.label ?? LEGACY_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

// True if this assessment predates Perspective (so the sixth dimension was never measured).
export function isEarlierVersion(scores: Record<string, unknown> | null | undefined): boolean {
  return !scores || typeof scores["perspective"] !== "number";
}

export const STATES = [
  "Surviving",
  "Unraveling",
  "Grieving",
  "Disconnected",
  "Stuck",
  "Reorienting",
  "Rebuilding",
  "Integrating",
  "Expanding",
  "Thriving",
] as const;
export type StateName = (typeof STATES)[number];

export function scoreToState(score: number): StateName {
  const bands: [number, StateName][] = [
    [10, "Surviving"], [20, "Unraveling"], [30, "Grieving"], [40, "Disconnected"],
    [50, "Stuck"], [60, "Reorienting"], [70, "Rebuilding"], [80, "Integrating"],
    [90, "Expanding"], [100, "Thriving"],
  ];
  for (const [max, state] of bands) {
    if (score <= max) return state;
  }
  return "Thriving";
}

const PILLAR_TO_EDGE: Record<PillarKey, string> = {
  identity: "Self-trust",
  belonging: "Boundaries",
  perspective: "Examined beliefs",
  purpose: "Direction",
  capacity: "Capacity",
  agency: "Courage",
};

export type PillarScores = Record<PillarKey, number>;
export type PillarStates = Record<PillarKey, StateName>;

export interface EdgeResult {
  primaryEdge: string | null;
  secondaryTension: string | null;
  insufficientEvidence: boolean;
}

export function identifyEdge(scores: PillarScores): EdgeResult {
  const entries = (Object.entries(scores) as [PillarKey, number][]).sort((a, b) => a[1] - b[1]);
  const [lowestPillar, lowestScore] = entries[0];
  const [secondPillar, secondScore] = entries[1];
  const highest = entries[entries.length - 1][1];

  if (highest - lowestScore < 8) {
    return { primaryEdge: null, secondaryTension: null, insufficientEvidence: true };
  }
  if (lowestScore >= 75) {
    return { primaryEdge: null, secondaryTension: null, insufficientEvidence: true };
  }

  const primaryEdge = PILLAR_TO_EDGE[lowestPillar];
  const gap = secondScore - lowestScore;
  const secondaryTension = gap <= 8 && secondScore < 65 ? PILLAR_TO_EDGE[secondPillar] : null;

  return { primaryEdge, secondaryTension, insufficientEvidence: false };
}

export interface ComputedProfile {
  pillarScores: PillarScores;
  pillarStates: PillarStates;
  primaryEdge: string | null;
  secondaryTension: string | null;
  insufficientEvidence: boolean;
}

export function computeProfile(answers: Record<string, number>): ComputedProfile {
  const pillarScores = {} as PillarScores;
  const pillarStates = {} as PillarStates;

  PILLARS.forEach((p) => {
    const vals = p.q.map((_, i) => {
      const raw = answers[`${p.key}_${i}`] ?? 5;
      return p.reverse[i] ? 11 - raw : raw;
    });
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const score = Math.round(avg * 10);
    pillarScores[p.key] = score;
    pillarStates[p.key] = scoreToState(score);
  });

  const edge = identifyEdge(pillarScores);

  return {
    pillarScores,
    pillarStates,
    primaryEdge: edge.primaryEdge,
    secondaryTension: edge.secondaryTension,
    insufficientEvidence: edge.insufficientEvidence,
  };
}


// Tensions: where two dimensions pull against each other. These are the most useful thing the Map can show,
// because a person can argue with a score but cannot ignore a gap. They are patterns to check against her
// own life, never a verdict. Deterministic: only the scores she gave, nothing guessed.
export interface Tension {
  a: PillarKey;
  b: PillarKey;
  title: string;
  question: string;
  gap: number;
}

const GAP = 20;

export function readTensions(scores: Partial<Record<string, number>>): Tension[] {
  const s = (k: PillarKey) => (typeof scores[k] === "number" ? (scores[k] as number) : null);
  const out: Tension[] = [];
  const add = (a: PillarKey, b: PillarKey, hi: boolean, title: string, question: string) => {
    const x = s(a);
    const y = s(b);
    if (x === null || y === null) return;
    const gap = hi ? x - y : y - x;
    if (gap >= GAP) out.push({ a, b, title, question, gap });
  };

  add("purpose", "agency", true, "Right now, the why is clearer than the action",
    "What is the smallest thing you could do this week that your purpose already asks of you, and what has stopped you?");
  add("perspective", "agency", true, "Right now, examining is ahead of moving",
    "Which insight have you already had that you have not yet acted on?");
  add("agency", "perspective", true, "Right now, moving is ahead of questioning",
    "Which of your current moves is built on a story you have not tested?");
  add("capacity", "purpose", true, "Right now, you have more to work with than you are aiming at",
    "If you had to spend your spare energy this month on one thing that matters, what would it be?");
  add("agency", "capacity", true, "Right now, the pace may be past what you can carry",
    "What is the cost of this pace, and who or what is paying it?");
  add("identity", "belonging", true, "Right now, you are better known to yourself than to others",
    "Who could you tell one true thing to this week?");
  add("belonging", "identity", true, "Right now, others hold you more firmly than you hold yourself",
    "When people describe you, what part of it do you not recognise or not believe?");
  add("capacity", "agency", true, "Right now, the means are there and the move is waiting",
    "What are you waiting for, and who decided you had to wait?");

  return out.sort((p, q) => q.gap - p.gap).slice(0, 3);
}
