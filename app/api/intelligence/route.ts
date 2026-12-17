import { NextResponse } from "next/server";
import { useAllowance } from "@/lib/thrivar/limits";
import { createClient } from "@/lib/supabase/server";
import { PILLARS } from "@/lib/thrivar/model";

// THRIVAR's brief: reads across what she has actually done (map, focus, steps, Weekly Assessments, kept insights)
// and says what it notices, with the evidence, one adjustment and one question.
// It never reads her journal text. It only counts journal entries. OPENROUTER_API_KEY stays on the server.

import { MODEL, BANNED, SPECIFIC } from "@/lib/thrivar/voice";
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);
const REVIEW_KEYS = ["progress", "did", "followedThrough", "struggled", "patterns", "unresolved", "taught", "adjust", "action", "commitment"];

export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return NextResponse.json({ error: "AI is not configured yet on this deployment." }, { status: 500 });

  const gate = await useAllowance(supabase, user.id, "brief");
  if (!gate.ok) return NextResponse.json({ error: gate.message, limit: true }, { status: 402 });

  const labelOf: Record<string, string> = { ...Object.fromEntries(PILLARS.map((p) => [p.key as string, p.label as string])), direction: "Direction" };

  const { data: profs } = await supabase
    .from("profiles")
    .select("completed_at, pillar_scores, transformation_map")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: true })
    .limit(20);
  const assessments = (profs ?? []).filter((p) => p.pillar_scores && typeof p.pillar_scores === "object");
  const lines: string[] = [];

  if (assessments.length > 0) {
    const first = assessments[0].pillar_scores as Record<string, number>;
    const last = assessments[assessments.length - 1].pillar_scores as Record<string, number>;
    lines.push(
      "Latest assessment answers (0-100): " +
        PILLARS.map((p) => `${p.label} ${Math.round(last[p.key] ?? 0)}`).join(", ")
    );
    if (assessments.length > 1) {
      lines.push(
        `The person has taken the assessment ${assessments.length} times. First time: ` +
          PILLARS.map((p) => `${p.label} ${Math.round(first[p.key] ?? 0)}`).join(", ")
      );
    }
  }

  const { data: focusRows } = await supabase
    .from("transformations")
    .select("dimension, from_state, to_state, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const focus = (focusRows ?? []).find((f) => f.status === "active");
  if (focus) {
    const days = Math.max(0, Math.round((Date.now() - new Date(String(focus.created_at)).getTime()) / 86400000));
    lines.push(
      `Current focus (${labelOf[focus.dimension as string] ?? "unspecified"}, set ${days} days ago): from "${str(focus.from_state)}" to "${str(focus.to_state)}".`
    );
  }
  const finished = (focusRows ?? []).filter((f) => f.status === "completed").length;
  if (finished > 0) lines.push(`Focuses the person has completed before: ${finished}.`);

  const { data: steps } = await supabase
    .from("weekly_assignments")
    .select("week_number, title, status")
    .eq("user_id", user.id)
    .order("week_number", { ascending: false })
    .limit(60);
  if (steps && steps.length > 0) {
    const latest = steps[0].week_number;
    const thisWeek = steps.filter((s) => s.week_number === latest);
    lines.push(
      `Steps this week (week ${latest}): ` +
        thisWeek.map((s) => `"${clip(str(s.title), 80)}" (${str(s.status) || "not started"})`).join("; ")
    );
    const byWeek: Record<number, { done: number; total: number }> = {};
    for (const s of steps) {
      const w = (byWeek[s.week_number] ??= { done: 0, total: 0 });
      w.total += 1;
      if (s.status === "completed") w.done += 1;
    }
    lines.push(
      "Steps completed by week: " +
        Object.entries(byWeek)
          .sort((a, b) => Number(b[0]) - Number(a[0]))
          .slice(0, 4)
          .map(([w, v]) => `week ${w}: ${v.done}/${v.total}`)
          .join(", ")
    );
  }

  const { data: reviews } = await supabase
    .from("weekly_reviews")
    .select("week_number, answers")
    .eq("user_id", user.id)
    .order("week_number", { ascending: false })
    .limit(2);
  if (reviews && reviews.length > 0) {
    const a = (reviews[0].answers ?? {}) as Record<string, unknown>;
    const quoted = REVIEW_KEYS.map((k) => (str(a[k]) ? `${k}: "${clip(str(a[k]), 260)}"` : "")).filter(Boolean).slice(0, 5);
    lines.push(`Weekly Assessments completed: ${reviews.length}+. Latest, in their own words: ${quoted.join(" | ") || "(little written)"}`);
  }

  const { data: kept } = await supabase
    .from("insights")
    .select("body")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(3);
  if (kept && kept.length > 0) lines.push("Things the person chose to keep: " + kept.map((k) => `"${clip(str(k.body), 200)}"`).join(" | "));

  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const { count: journal30 } = await supabase
    .from("journal_entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since);
  lines.push(`Journal entries in the last 30 days: ${journal30 ?? 0} (content is private and not read).`);

  const system =
    "You are the intelligence inside THRIVAR, a personal transformation system. You challenge growth: you notice the gap between what a person says and what they do, and you ask the question they are avoiding, with care. " +
    "Your job is to connect what the person has discovered, guide what the person changes, and build on how the person grows. " +
    "Read the facts you are given and write a short brief for them, in plain warm language, addressed as 'you'.\n" +
    "Rules:\n" +
    "- Use ONLY the facts given. Never invent events, feelings or history.\n" +
    "- Never tell them who the person is, never diagnose, never use clinical words. Describe patterns in what the person DID or SAID, and where things are right now, with room to change.\n" +
    "- Each 'noticed' item must have 'evidence': the specific fact it rests on (a number, a step, a phrase of theirs).\n" +
    "- 'adjustment': one concrete change to try this coming week that fits their focus. A small action the person can do themselves.\n" +
    "- 'question': one honest, pointed question tied to what the person wrote or did. Prefer the question that tests a belief or names a gap between intention and action. Never a generic reflective question.\n" +
    "- Challenge the thinking, never the person's worth. Never flatter. If there is a gap between their stated focus and what they actually did, name it plainly and kindly.\n" +
    "- " + SPECIFIC + "\n" +
    "- " + BANNED + "\n" +
    "- Do not say 'reach out to someone you trust' or 'seek therapy' unless the person describes real distress or danger.\n" +
    "- If there is very little data, give 1 noticed item at most, say honestly that there is not enough yet, and make the adjustment about building the record (for example completing a step or a Weekly Assessment).\n" +
    "Respond with ONLY valid JSON: " +
    '{"noticed":[{"text":string,"evidence":string}],"adjustment":string,"question":string}';

  let ai: Response;
  try {
    ai = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `Facts about their work in THRIVAR:\n${lines.join("\n")}\n\nWrite their brief.` },
        ],
        max_tokens: 700,
        response_format: { type: "json_object" },
      }),
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the AI service." }, { status: 502 });
  }
  if (!ai.ok) return NextResponse.json({ error: `AI request failed (${ai.status}).` }, { status: 502 });

  const data = await ai.json();
  const raw: string = data?.choices?.[0]?.message?.content ?? "";
  const s = raw.indexOf("{");
  const e = raw.lastIndexOf("}");
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
  } catch {
    return NextResponse.json({ error: "Could not read the brief. Please try again." }, { status: 502 });
  }

  const noticed = (Array.isArray(parsed.noticed) ? parsed.noticed : [])
    .map((n) => {
      const o = (n && typeof n === "object" ? n : {}) as Record<string, unknown>;
      return { text: clip(str(o.text), 300), evidence: clip(str(o.evidence), 200) };
    })
    .filter((n) => n.text)
    .slice(0, 3);
  const brief = { noticed, adjustment: clip(str(parsed.adjustment), 400), question: clip(str(parsed.question), 300) };
  if (noticed.length === 0 && !brief.adjustment) {
    return NextResponse.json({ error: "The brief came back empty. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ ok: true, brief });
}
