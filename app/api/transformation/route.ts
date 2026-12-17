import { NextResponse } from "next/server";
import { useAllowance } from "@/lib/thrivar/limits";
import { createClient } from "@/lib/supabase/server";
import { PILLARS } from "@/lib/thrivar/model";

// "What we are changing": the one focus a person chooses to work on.
// The AI may PROPOSE a focus from her map. She edits it and decides. Nothing is saved until she saves.
// Server-side only: OPENROUTER_API_KEY never reaches the browser.

import { MODEL, BANNED, SPECIFIC } from "@/lib/thrivar/voice";
const KEYS: string[] = PILLARS.map((p) => p.key as string);
const COLS = "id, dimension, from_state, to_state, why, commitment, status, created_at, completed_at";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];

async function authed() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// Her current focus and the ones she has finished or set aside.
export async function GET() {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data, error } = await supabase
    .from("transformations")
    .select(COLS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  // If the table is not there yet, the app still works, it just has no focus.
  if (error || !data) return NextResponse.json({ active: null, past: [] });
  return NextResponse.json({
    active: data.find((r) => r.status === "active") ?? null,
    past: data.filter((r) => r.status !== "active"),
  });
}

export async function POST(request: Request) {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = str(body.action);

  // ---- complete: she marks the focus as done
  if (action === "complete") {
    const id = str(body.id);
    if (!id) return NextResponse.json({ error: "Missing focus" }, { status: 400 });
    const { error } = await supabase
      .from("transformations")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: "Could not update your focus. Try again." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // ---- save: create a new focus, or update the one she is editing
  if (action === "save") {
    const from = str(body.from).slice(0, 400);
    const to = str(body.to).slice(0, 400);
    if (!from || !to) {
      return NextResponse.json({ error: "Write both where you are now and where you want to move to." }, { status: 400 });
    }
    const dimension = KEYS.includes(str(body.dimension)) ? str(body.dimension) : null;
    const fields = {
      dimension,
      from_state: from,
      to_state: to,
      why: str(body.why).slice(0, 600) || null,
      commitment: str(body.commitment).slice(0, 400) || null,
    };

    const id = str(body.id);
    if (id) {
      const { data, error } = await supabase
        .from("transformations")
        .update(fields)
        .eq("id", id)
        .eq("user_id", user.id)
        .select(COLS)
        .maybeSingle();
      if (error || !data) return NextResponse.json({ error: "Could not save your focus. Try again." }, { status: 500 });
      return NextResponse.json({ ok: true, focus: data });
    }

    // A new focus sets any earlier active one aside (it stays in her history).
    await supabase
      .from("transformations")
      .update({ status: "paused" })
      .eq("user_id", user.id)
      .eq("status", "active");
    const { data, error } = await supabase
      .from("transformations")
      .insert({ user_id: user.id, ...fields, status: "active" })
      .select(COLS)
      .maybeSingle();
    if (error || !data) {
      return NextResponse.json(
        { error: "Could not save your focus. If this keeps happening, the focus table may not be set up yet." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, focus: data });
  }

  // ---- draft: a suggestion from her map, for her to edit
  if (action === "draft") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const map = (profile?.transformation_map ?? null) as Record<string, unknown> | null;
    if (!map || !str(map.whereYouAre)) {
      return NextResponse.json({ error: "Generate your Transformation Map from Home first." }, { status: 400 });
    }

    const priorities = (Array.isArray(map.priorities) ? map.priorities : [])
      .map((p) => {
        const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
        return str(o.dimension) && str(o.why) ? `${str(o.dimension)}: ${str(o.why)}` : "";
      })
      .filter(Boolean);

    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      return NextResponse.json({ error: "AI is not configured yet on this deployment." }, { status: 500 });
    }

    const gate = await useAllowance(supabase, user.id, "draft");
    if (!gate.ok) return NextResponse.json({ error: gate.message, limit: true }, { status: 402 });

    const system =
      "You help one person choose a single thing to change, inside THRIVAR, a personal transformation app. " +
      "You only PROPOSE. The person edits and decides, so write it as a draft in their own voice, in the first person. " +
      "Use only what is given. Never invent facts about their life. Never diagnose, never use clinical language. " +
      "Never describe who the person is (no 'I am a ... person'). Describe a pattern the person is in right now and a direction the person is moving toward. " +
      "Rules:\n" +
      "- 'from': the present pattern, in everyday words, under 150 characters, starting with 'I'.\n" +
      "- 'to': the direction the person wants instead, realistic for about 90 days, under 150 characters, starting with 'I'.\n" +
      "- 'why': one sentence on why this one matters, grounded in their map.\n" +
      "- 'commitment': one small thing the person can do themselves this week (10 to 30 minutes). Never 'talk to someone' or 'seek therapy'.\n" +
      "- Pick the single dimension where attention would help most. Prefer the change that stretches them: the one that tests a belief or closes a gap between what they say they want and what they do, not the most comfortable one.\n" +
      "- " + SPECIFIC + "\n" +
      "- " + BANNED + "\n" +
      "Respond with ONLY valid JSON: " +
      '{"dimension": one of identity|perspective|belonging|purpose|capacity|agency, "from": string, "to": string, "why": string, "commitment": string}';

    const user_ =
      `Their Transformation Map:\n` +
      `Where the person is: ${str(map.whereYouAre)}\n` +
      `Primary strain: ${str(map.primaryStrain)}\n` +
      `Strongest foundation: ${str(map.strongestFoundation)}\n` +
      `Where attention may help:\n${priorities.join("\n")}\n` +
      `Steps from the map:\n${strList(map.nextSteps).join("\n")}\n\nPropose one focus.`;

    let ai: Response;
    try {
      ai = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user_ },
          ],
          max_tokens: 500,
          response_format: { type: "json_object" },
        }),
      });
    } catch {
      return NextResponse.json({ error: "Could not reach the AI service." }, { status: 502 });
    }
    if (!ai.ok) {
      return NextResponse.json({ error: `AI request failed (${ai.status}).` }, { status: 502 });
    }

    const data = await ai.json();
    const raw: string = data?.choices?.[0]?.message?.content ?? "";
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
    } catch {
      return NextResponse.json({ error: "Could not read the suggestion. Please try again." }, { status: 502 });
    }

    const dim = str(parsed.dimension).toLowerCase();
    const draft = {
      dimension: KEYS.includes(dim) ? dim : "",
      from: str(parsed.from).slice(0, 400),
      to: str(parsed.to).slice(0, 400),
      why: str(parsed.why).slice(0, 600),
      commitment: str(parsed.commitment).slice(0, 400),
    };
    if (!draft.from || !draft.to) {
      return NextResponse.json({ error: "The suggestion was incomplete. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, draft });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
