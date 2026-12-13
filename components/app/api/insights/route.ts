import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PILLARS } from "@/lib/thrivar/model";

// Insights she chooses to keep. Private to her (row-level security).
const KEYS: string[] = PILLARS.map((p) => p.key as string);
const SOURCES = ["coach", "journal", "assessment", "manual"];

async function authed() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const { data, error } = await supabase
    .from("insights")
    .select("id, body, source, dimension, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return NextResponse.json({ insights: [] });
  return NextResponse.json({ insights: data });
}

export async function POST(request: Request) {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 1500) : "";
  if (!body) return NextResponse.json({ error: "Write the insight first." }, { status: 400 });
  const source = SOURCES.includes(String(b.source)) ? String(b.source) : "manual";
  const dimension = KEYS.includes(String(b.dimension)) ? String(b.dimension) : null;

  const { data, error } = await supabase
    .from("insights")
    .insert({ user_id: user.id, body, source, dimension })
    .select("id, body, source, dimension, created_at")
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json({ error: "Could not keep that insight. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, insight: data });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await authed();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing insight" }, { status: 400 });
  const { error } = await supabase.from("insights").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Could not remove it. Try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
