import type { PillarKey } from "@/lib/thrivar/model";

// What the Map says to the person about each dimension, in "you". It follows the result, and it still pushes
// when the result is high. It describes where they are right now, never who they are.
type Band = "low" | "mid" | "high";

const band = (score: number): Band => (score < 45 ? "low" : score <= 70 ? "mid" : "high");

const READING: Record<Exclude<PillarKey, "identity">, Record<Band, string>> = {
  perspective: {
    low: "Your answers suggest you may be holding beliefs you have not tested. Pick one that keeps showing up. What is the evidence for it, and what is the evidence against it?",
    mid: "You question some of what you believe and protect the rest. Which belief are you least willing to look at?",
    high: "Your answers say you test what you believe. Now test the testing: where do you still defend an idea only because it is yours?",
  },
  belonging: {
    low: "Your answers suggest few people see the real you right now, or that you are performing for the ones who do. Who could you tell one true thing this week?",
    mid: "You are known by some people and performing for others. Who gets the performance, and what are you protecting?",
    high: "Your answers say you are known and held. Do those people see you struggle, or only see you doing well?",
  },
  purpose: {
    low: "Your answers suggest the why is unclear right now. What would you refuse to give up, and does your week show it?",
    mid: "You have a sense of what you are here for, and you are not fully steering by it. What did you say yes to recently that it did not ask for?",
    high: "Your answers say you know what you are called to do. What are you doing this week that proves it, and what would you have to stop?",
  },
  capacity: {
    low: "Your answers suggest you are carrying more than you have right now. What is one thing you could put down, and what is stopping you?",
    mid: "You have some room and you are stretched in places. Which of your 'too busy' answers is true, and which is a habit?",
    high: "Your answers say you have the energy and support for this season. Where are you using it, and where is it sitting unused?",
  },
  agency: {
    low: "Your answers suggest you are waiting more than deciding right now. What have you been waiting for, and who decided you had to wait?",
    mid: "You act on some decisions and delay others. Which decision are you avoiding?",
    high: "Your answers say you decide and act. Are you moving toward what you chose, or just moving fast?",
  },
};

const IDENTITY: Record<Band, string> = {
  low: "Your answers suggest a gap between who you say you are and how you are living right now. That is not a verdict. It is the first place worth looking.",
  mid: "Part of who you say you are is showing up in your choices, and part is not. Which part is not?",
  high: "Your answers say your choices mostly match who you say you are. Test that. When did you last act against it, and what did it cost you?",
};

// Identity has three layers, so when the individual answers were saved, the weakest layer decides the wording.
function identityByLayer(answers: Record<string, number> | null | undefined): string | null {
  if (!answers) return null;
  const a = answers["identity_0"];
  const d = answers["identity_1"];
  const e = answers["identity_2"];
  if (![a, d, e].every((n) => typeof n === "number")) return null;
  const lowest = Math.min(a, d, e);
  const highest = Math.max(a, d, e);
  if (highest - lowest < 2) return null; // no clear weakest layer; use the overall reading
  if (lowest === e && a >= 6) {
    return "Your answers say you know who you are. They also suggest you are not exercising it much right now. Knowing is not the same as living it. What will you do this week that proves it?";
  }
  if (lowest === a) {
    return "Your answers suggest the knowing itself is still forming right now. What do you already know for sure about yourself, and how do you know it?";
  }
  if (lowest === d) {
    return "You may know who you are, but not yet how to use it. Which of your strengths are you leaving unused?";
  }
  return null;
}

export function readDimension(
  key: PillarKey | string,
  score: number,
  answers?: Record<string, number> | null
): string {
  if (key === "identity") return identityByLayer(answers) ?? IDENTITY[band(score)];
  const set = (READING as Record<string, Record<Band, string>>)[key];
  return set ? set[band(score)] : "";
}
