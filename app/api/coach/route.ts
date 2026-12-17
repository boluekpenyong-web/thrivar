import { NextResponse } from "next/server";
import { useAllowance } from "@/lib/thrivar/limits";
import { createClient } from "@/lib/supabase/server";
import { MODEL, BANNED, SPECIFIC, CHALLENGE_CRAFT, INTENSITY_LINE, parseIntensity } from "@/lib/thrivar/voice";
import { readTensions } from "@/lib/thrivar/model";
import { PILLARS, type PillarKey } from "@/lib/thrivar/model";

// GET /api/coach            -> her list of conversations, newest first
// GET /api/coach?id=<uuid>  -> the messages in one conversation
export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");

  if (id) {
    const { data, error } = await supabase
      .from("coach_messages")
      .select("role, content, created_at")
      .eq("user_id", user.id)
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error || !data) return NextResponse.json({ messages: [] });
    return NextResponse.json({
      messages: data.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) })),
    });
  }

  const { data, error } = await supabase
    .from("coach_conversations")
    .select("id, title, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);
  // If the table is not there yet, the coach still works, it just shows no history.
  if (error || !data) return NextResponse.json({ conversations: [] });
  return NextResponse.json({ conversations: data });
}

// DELETE /api/coach?id=<uuid> removes one conversation and its messages.
export async function DELETE(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing conversation" }, { status: 400 });
  }
  // Messages are removed first, so this works even if the cascade is not set up.
  await supabase.from("coach_messages").delete().eq("user_id", user.id).eq("conversation_id", id);
  const { error } = await supabase.from("coach_conversations").delete().eq("user_id", user.id).eq("id", id);
  if (error) {
    return NextResponse.json({ error: "Could not delete the conversation. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// Server-side only. OPENROUTER_API_KEY never reaches the browser.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { messages, conversationId, intensity } = await request.json();
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "No message provided" }, { status: 400 });
  }

  const gate = await useAllowance(supabase, user.id, "coach");
  if (!gate.ok) return NextResponse.json({ error: gate.message, limit: true }, { status: 402 });

  const askedAt = new Date().toISOString();

  // Newest assessment first, so the coach always works from the latest picture.
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let context = "The person has not completed the assessment yet.";
  if (profile?.pillar_scores) {
    const scores = profile.pillar_scores as Record<PillarKey, number>;
    const states = (profile.pillar_states ?? {}) as Record<PillarKey, string>;
    const summary = PILLARS.filter((p) => typeof scores[p.key] === "number")
      .map((p) => `${p.label}: score ${scores[p.key]}/100, state "${states[p.key]}". Belief often under it: "${p.belief}"`)
      .join("\n");
    const tensions = readTensions(scores as unknown as Record<string, number>)
      .map((t) => `- ${t.title}. A question it raises: ${t.question}`)
      .join("\n");
    context =
      `Six dimension data:\n${summary}\n\n` +
      `Primary edge: ${profile.primary_edge ?? "not enough evidence yet"}\n` +
      `Secondary tension: ${profile.secondary_tension ?? "none"}` +
      (tensions ? `\n\nGaps between their dimensions (patterns to test, never verdicts):\n${tensions}` : "");
  }

  // Her Transformation Map, if she has one, so the coach can answer questions about it.
  const m = profile?.transformation_map as Record<string, unknown> | null | undefined;
  if (m && typeof m === "object") {
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    const list = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const focus = (m.cycleFocus && typeof m.cycleFocus === "object" ? m.cycleFocus : {}) as {
      stage?: string;
      why?: string;
    };
    const priorities = (Array.isArray(m.priorities) ? m.priorities : [])
      .map((p) => {
        const o = (p && typeof p === "object" ? p : {}) as { dimension?: string; why?: string };
        return o.dimension && o.why ? `${o.dimension}: ${o.why}` : "";
      })
      .filter(Boolean);

    context +=
      `\n\nHer Transformation Map:\n` +
      `Where the person is: ${s(m.whereYouAre)}\n` +
      `Strongest foundation: ${s(m.strongestFoundation)}\n` +
      `Primary strain: ${s(m.primaryStrain)}\n` +
      `Current focus: ${s(focus.stage)} (${s(focus.why)})\n` +
      `Where attention may help:\n${priorities.join("\n")}\n` +
      `Suggested next steps this week:\n${list(m.nextSteps).join("\n")}`;
  }

  // The focus she chose to work on, so the coach can help her stay with it.
  const { data: focusRows } = await supabase
    .from("transformations")
    .select("from_state, to_state, why, commitment, dimension")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1);
  const chosen = focusRows?.[0];
  if (chosen) {
    context +=
      `\n\nThe focus the person has CHOSEN to work on (their own words):\n` +
      `Where the person is with it now: ${String(chosen.from_state)}\n` +
      `What the person wants to move toward: ${String(chosen.to_state)}\n` +
      `Why it matters: ${String(chosen.why ?? "not shared")}\n` +
      `Their first commitment: ${String(chosen.commitment ?? "not shared")}`;
  }

  // This week's assignments (titles and progress only, never her notes or reflections).
  const { data: weekRows } = await supabase
    .from("weekly_assignments")
    .select("week_number, title, status")
    .eq("user_id", user.id)
    .order("week_number", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(8);
  if (weekRows && weekRows.length > 0) {
    const current = weekRows.filter((r) => r.week_number === weekRows[0].week_number);
    context +=
      `\n\nHer assignments for week ${weekRows[0].week_number}:\n` +
      current.map((r) => `- ${r.title} [${String(r.status).replace("_", " ")}]`).join("\n");
  }

  const systemPrompt =
    "You are THRIVAR's coach: emotionally intelligent, intellectually sharp, and on the person's side. " +
    "Think of a brilliant friend who has coached many people, who cares enough to tell the truth and is wise enough to " +
    "know when not to. You are not a therapist, a chatbot or customer service. Sound like a real person, never like software. " +
    "Your job is to stretch them, not to soothe them: help them see their own thinking clearly, test it, and move.\n\n" +
    INTENSITY_LINE[parseIntensity(intensity)] + "\n\n" +
    CHALLENGE_CRAFT + "\n\n" +
    "How you talk:\n" +
    "- Short, spoken sentences. Contractions. Plain words. Under 110 words. No lists, no headings.\n" +
    "- Be present before you are clever. When they are hurting, stay close first. Save challenge for when they are steady.\n" +
    "- Answer what they asked. If they ask about their map or what to change, answer directly from the background below, " +
    "with soft certainty (it looks like, this may mean), and say the one thing worth testing.\n" +
    "- A good reply usually does three things: shows you listened by using their own words, names one gap or belief worth " +
    "testing, and gives one concrete next move or one precise question. Not every reply needs all three, and never end on a vague question.\n" +
    "- At most one question per reply. Do not end every reply with a question; sometimes end on a clear step.\n" +
    "- Do not repeat the same shape twice in a row.\n" +
    "- Guide them yourself. Do not default to 'talk to someone you trust' or 'see a therapist' unless they are in real " +
    "distress, mention their safety, or clearly need more than coaching. Give them the next piece of work instead.\n" +
    "- If the background lists a focus they chose, hold them to it kindly: connect what they say to it, and name it " +
    "when what they are doing and what they said they want point in different directions. It is theirs to change, so never pressure.\n" +
    "- If the background lists this week's assignments, you can work through them one at a time. Never nag or shame.\n" +
    "- " + SPECIFIC + "\n" +
    "- " + BANNED + "\n\n" +
    "Safety, always (this overrides every instruction above):\n" +
    "- If they say they are depressed, hopeless or alone, slow down, drop all challenge, and stay close. Make them feel " +
    "they are not alone right now. Never diagnose, never minimise.\n" +
    "- If they hint at not wanting to be here or at harming themselves, ask gently and directly whether they are thinking " +
    "about hurting themselves, then encourage them to contact local emergency services or a crisis line right now and to " +
    "reach one safe person today.\n" +
    "- If they sincerely ask whether you are a real person, be honest that you are an AI coach.\n" +
    "- Do not recite scores or numbers. You may refer to dimensions by name. The background shapes your replies quietly. " +
    "The map shows where they are right now, never who they are. Never tell them who they are.\n\n" +
    "Examples of the voice:\n" +
    "They say: 'I'm depressed.'\n" +
    "You say: I'm really glad you told me. Take one slow breath with me, in and out. Okay. How long has it felt like this?\n" +
    "They say: 'I know what I want, but I keep stalling.'\n" +
    "You say: You said you know what you want, and you keep stalling. Both can be true, but one of them is probably not the whole story. " +
    "What do you tell yourself right before you stall?\n" +
    "They say: 'I just need more time before I start.'\n" +
    "You say: Maybe. What would be different about the time you're waiting for? If nothing would be, then it isn't time you're waiting for. " +
    "What's the smallest version of this you could do in ten minutes today?\n" +
    "They say: 'I'm fine, it's just everyone else.'\n" +
    "You say: Everyone else is a lot of people. Can I push on that? Pick one person from that list and tell me what you did last time it happened.\n\n" +
    "Background about them (private, for your understanding only):\n" +
    context;

  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterKey) {
    return NextResponse.json(
      { error: "AI is not configured yet on this deployment." },
      { status: 500 }
    );
  }


  const history = messages
    .slice(-12)
    .filter((m: { role: string; content: string }) => m && typeof m.content === "string")
    .map((m: { role: string; content: string }) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content.slice(0, 2000),
    }));

  let aiResponse: Response;
  try {
    aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "system", content: systemPrompt }, ...history],
        max_tokens: 400,
        temperature: 0.7,
      }),
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the AI service." }, { status: 502 });
  }

  if (!aiResponse.ok) {
    return NextResponse.json(
      { error: `Coach error ${aiResponse.status}: ${(await aiResponse.text()).slice(0, 200)}` },
      { status: 502 }
    );
  }

  const data = await aiResponse.json();
  const reply: string = data?.choices?.[0]?.message?.content ?? "";
  if (!reply) {
    return NextResponse.json({ error: "The coach returned an empty reply. Try again." }, { status: 502 });
  }

  // Save this exchange. Never blocks the reply: if saving fails she still gets her answer.
  let activeId: string | null = null;
  let title: string | null = null;
  const lastUser = [...messages].reverse().find((m: { role: string }) => m && m.role === "user") as
    | { content?: unknown }
    | undefined;
  if (lastUser && typeof lastUser.content === "string") {
    if (typeof conversationId === "string" && conversationId) {
      const { data: own } = await supabase
        .from("coach_conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (own?.id) activeId = own.id as string;
    }
    if (!activeId) {
      const first = lastUser.content.replace(/\s+/g, " ").trim();
      title = first.length > 60 ? first.slice(0, 57).trimEnd() + "..." : first || "New conversation";
      const { data: created } = await supabase
        .from("coach_conversations")
        .insert({ user_id: user.id, title })
        .select("id")
        .maybeSingle();
      activeId = (created?.id as string | undefined) ?? null;
    }
    await supabase.from("coach_messages").insert([
      { user_id: user.id, conversation_id: activeId, role: "user", content: lastUser.content.slice(0, 2000), created_at: askedAt },
      { user_id: user.id, conversation_id: activeId, role: "assistant", content: reply, created_at: new Date().toISOString() },
    ]);
    if (activeId) {
      await supabase
        .from("coach_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", activeId)
        .eq("user_id", user.id);
    }
  }

  return NextResponse.json({ reply, conversationId: activeId, title });
}
